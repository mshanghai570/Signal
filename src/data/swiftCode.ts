import { CodeFile } from '../types';

export const swiftCodeFiles: CodeFile[] = [
  {
    id: 'spm',
    fileName: 'Package.swift',
    language: 'swift',
    path: 'Project Configuration / Swift Package Manager',
    description: 'SPM configuration to add llama.cpp as a dependency, configured with Metal optimization flags.',
    code: `// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "LocalLLMChat",
    platforms: [
        .iOS(.v17) // iOS 17+ for high-performance Swift/C++ interoperability
    ],
    dependencies: [
        // Integrate llama.cpp as a direct Swift Package Manager dependency
        .package(url: "https://github.com/ggerganov/llama.cpp.git", branch: "master")
    ],
    targets: [
        .executableTarget(
            name: "LocalLLMChat",
            dependencies: [
                .product(name: "llama", package: "llama.cpp")
            ],
            path: "Sources",
            resources: [
                // Add any local bundled models if needed
            ],
            cSettings: [
                // Enable Metal acceleration compilation for Apple Silicon GPUs
                .define("GGML_USE_METAL"),
                .define("GGML_METAL_NDEBUG")
            ],
            swiftSettings: [
                .interoperabilityMode(.Cxx) // Enable modern Swift/C++ Interoperability
            ]
        )
    ]
)`
  },
  {
    id: 'model-manager',
    fileName: 'ModelManager.swift',
    language: 'swift',
    path: 'App/Models/ModelManager.swift',
    description: 'Handles importing GGUF files from the Files app via UIDocumentPickerViewController and copying them to the Documents directory.',
    code: `import SwiftUI
import UniformTypeIdentifiers

@Observable
final class ModelManager {
    static let shared = ModelManager()
    
    // List of available .gguf model files in the Documents directory
    var availableModels: [URL] = []
    var isImporting = false
    var errorMessage: String?
    
    private let fileManager = FileManager.default
    
    var documentsDirectory: URL {
        fileManager.urls(for: .documentDirectory, in: .userDomainMask).first!
    }
    
    init() {
        refreshAvailableModels()
    }
    
    /// Scans the Documents directory for any files ending in .gguf
    func refreshAvailableModels() {
        do {
            let fileURLs = try fileManager.contentsOfDirectory(at: documentsDirectory, includingPropertiesForKeys: nil)
            self.availableModels = fileURLs.filter { $0.pathExtension.lowercased() == "gguf" }
        } catch {
            self.errorMessage = "Failed to scan Documents directory: \\(error.localizedDescription)"
        }
    }
    
    /// Handles copying the imported GGUF file from the external location (sandbox/Files app) 
    /// to our application's local Documents directory.
    func importModel(from externalURL: URL) {
        // Start accessing security-scoped resource
        guard externalURL.startAccessingSecurityScopedResource() else {
            self.errorMessage = "Permission denied to access the GGUF file."
            return
        }
        
        defer {
            externalURL.stopAccessingSecurityScopedResource()
        }
        
        let destinationURL = documentsDirectory.appendingPathComponent(externalURL.lastPathComponent)
        
        // Ensure we don't overwrite if it already exists
        if fileManager.fileExists(atPath: destinationURL.path) {
            self.errorMessage = "Model '\\(externalURL.lastPathComponent)' already exists locally."
            return
        }
        
        do {
            try fileManager.copyItem(at: externalURL, to: destinationURL)
            refreshAvailableModels()
            print("Successfully imported model to: \\(destinationURL.path)")
        } catch {
            self.errorMessage = "Failed to copy model file: \\(error.localizedDescription)"
        }
    }
    
    /// Deletes a local GGUF model file
    func deleteModel(at url: URL) {
        do {
            try fileManager.removeItem(at: url)
            refreshAvailableModels()
        } catch {
            self.errorMessage = "Failed to delete model: \\(error.localizedDescription)"
        }
    }
}

// MARK: - Document Picker Supporting Component
struct GGUFDocumentPicker: UIViewControllerRepresentable {
    let onPick: (URL) -> Void
    
    func makeUIViewController(context: Context) -> UIDocumentPickerViewController {
        // GGUFs typically don't have a unique uniform type identifier registered, 
        // so we can filter by the .gguf file extension or use public.data
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.data, .content])
        picker.delegate = context.coordinator
        picker.allowsMultipleSelection = false
        return picker
    }
    
    func updateUIViewController(_ uiViewController: UIDocumentPickerViewController, context: Context) {}
    
    func makeCoordinator() -> Coordinator {
        Coordinator(parent: self)
    }
    
    class Coordinator: NSObject, UIDocumentPickerDelegate {
        let parent: GGUFDocumentPicker
        
        init(parent: GGUFDocumentPicker) {
            self.parent = parent
        }
        
        func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
            guard let url = urls.first else { return }
            parent.onPick(url)
        }
    }
}`
  },
  {
    id: 'llm-service',
    fileName: 'LLMService.swift',
    language: 'swift',
    path: 'App/Services/LLMService.swift',
    description: 'The core Swift-to-C++ llama.cpp inference engine. Spawns context, sets up Metal GPU offloading, and streams tokens asynchronously.',
    code: `import Foundation
import llama // Swift package product exposed by llama.cpp SPM integration

@Observable
final class LLMService {
    private var model: OpaquePointer? // llama_model*
    private var context: OpaquePointer? // llama_context*
    private var isMetalAvailable: Bool = false
    
    var isLoaded = false
    var isGenerating = false
    var statusMessage = "Idle"
    
    init() {
        #if targetEnvironment(simulator)
        isMetalAvailable = false
        statusMessage = "Simulator detected: Running on CPU"
        #else
        // Metal is fully supported on iPhone 15 Pro hardware.
        isMetalAvailable = true
        statusMessage = "Metal GPU acceleration available"
        #endif
        
        // Initialize llama backend once globally
        llama_backend_init()
    }
    
    deinit {
        unloadModel()
        llama_backend_free()
    }
    
    /// Unloads current context and model to free up iPhone RAM
    func unloadModel() {
        if let context {
            llama_free(context)
            self.context = nil
        }
        if let model {
            llama_model_free(model)
            self.model = nil
        }
        isLoaded = false
        statusMessage = "Model unloaded"
    }
    
    /// Loads a GGUF model and configures llama.cpp context parameters.
    /// Incorporates optimized Metal (GPU) offloading settings.
    func loadModel(at url: URL) async throws {
        unloadModel()
        statusMessage = "Loading model to RAM..."
        
        let path = url.path
        
        // Configure model parameters
        var modelParams = llama_model_default_params()
        
        if isMetalAvailable {
            // For iPhone 15 Pro (A17 Pro with 8GB RAM), we want to offload 
            // as many layers as possible to the GPU to hit high tokens/sec.
            // Setting n_gpu_layers to a high number (e.g., 32 or 99) forces llama.cpp
            // to offload all available layers to Metal.
            modelParams.n_gpu_layers = 99 
            print("LLMService: Metal GPU Acceleration enabled (n_gpu_layers = 99)")
        } else {
            modelParams.n_gpu_layers = 0
            print("LLMService: Running on CPU only")
        }
        
        // Load the model
        guard let loadedModel = llama_load_model_from_file(path.cString(using: .utf8), modelParams) else {
            statusMessage = "Failed to load llama.cpp model from disk."
            throw NSError(domain: "LLMService", code: 1, userInfo: [NSLocalizedDescriptionKey: "Failed to load model"])
        }
        
        self.model = loadedModel
        
        // Configure context parameters
        var ctxParams = llama_context_default_params()
        ctxParams.n_ctx = 2048 // Standard context size for mobile devices
        ctxParams.n_batch = 512 // Batch size for prefill
        ctxParams.n_threads = UInt32(ProcessInfo.processInfo.activeProcessorCount - 2) // Reserve 2 cores for OS responsiveness
        ctxParams.n_threads_batch = ctxParams.n_threads
        
        // Create the inference context
        guard let createdCtx = llama_new_context_with_model(loadedModel, ctxParams) else {
            llama_model_free(loadedModel)
            self.model = nil
            statusMessage = "Failed to allocate context with model."
            throw NSError(domain: "LLMService", code: 2, userInfo: [NSLocalizedDescriptionKey: "Failed to create context"])
        }
        
        self.context = createdCtx
        self.isLoaded = true
        self.statusMessage = isMetalAvailable ? "Active (GPU Metal Accelerated)" : "Active (CPU Mode)"
    }
    
    /// Core inference stream. Takes a user prompt, converts to tokens, runs prefill batch, 
    /// and streams predicted tokens asynchronously back to the caller.
    func generateResponse(for prompt: String, systemPrompt: String = "You are a helpful, local AI assistant on iPhone.") -> AsyncStream<String> {
        return AsyncStream { continuation in
            guard isLoaded, let model, let context else {
                continuation.yield("Error: Model or context not loaded.")
                continuation.finish()
                return
            }
            
            isGenerating = true
            
            // Format standard chat template (e.g., ChatML structure)
            let formattedPrompt = "<|im_start|>system\\n\\(systemPrompt|)<|im_end|>\\n<|im_start|>user\\n\\(prompt)<|im_end|>\\n<|im_start|>assistant\\n"
            
            // Convert String to Tokens
            let maxTokens = 2048
            var tokens = [llama_token](repeating: 0, count: maxTokens)
            let tokenCount = llama_tokenize(model, formattedPrompt, Int32(formattedPrompt.utf8.count), &tokens, Int32(maxTokens), true, false)
            
            guard tokenCount > 0 else {
                continuation.yield("Error: Tokenization failed.")
                continuation.finish()
                self.isGenerating = false
                return
            }
            
            let finalPromptTokens = Array(tokens[0..<Int(tokenCount)])
            
            // Create batch and feed prompt tokens
            var batch = llama_batch_init(Int32(finalPromptTokens.count), 0, 1)
            defer { llama_batch_free(batch) }
            
            for i in 0..<finalPromptTokens.count {
                llama_batch_add(&batch, finalPromptTokens[i], Int32(i), [0], i == finalPromptTokens.count - 1)
            }
            
            // Evaluate/Prefill batch
            if llama_decode(context, batch) != 0 {
                continuation.yield("Error: Prefill decoding failed.")
                continuation.finish()
                self.isGenerating = false
                return
            }
            
            // Autoregressive token generation loop
            var currentPos = Int32(finalPromptTokens.count)
            var lastToken = finalPromptTokens.last!
            
            Task {
                while isGenerating && currentPos < ctxParams.n_ctx {
                    // Sample next token
                    let logits = llama_get_logits(context)
                    let n_vocab = llama_n_vocab(model)
                    
                    var candidates = [llama_token_data]()
                    candidates.reserveCapacity(Int(n_vocab))
                    for token_id in 0..<n_vocab {
                        candidates.append(llama_token_data(id: token_id, logit: logits![Int(token_id)], p: 0.0))
                    }
                    
                    var candidates_p = llama_token_data_array(data: candidates.withUnsafeMutableBufferPointer { $0.baseAddress }, size: Int(n_vocab), sorted: false)
                    
                    // Simple greedy sampling or temperature sampling
                    let sampledToken = llama_sample_token_greedy(context, &candidates_p)
                    
                    // End of response markers
                    if sampledToken == llama_token_eos(model) || currentPos >= 512 {
                        break
                    }
                    
                    // Convert Token to string piece
                    var pieceBytes = [Int8](repeating: 0, count: 256)
                    let pieceLen = llama_token_to_piece(model, sampledToken, &pieceBytes, 256)
                    
                    if pieceLen > 0 {
                        let data = Data(bytes: pieceBytes, count: Int(pieceLen))
                        if let pieceString = String(data: data, encoding: .utf8) {
                            continuation.yield(pieceString)
                        }
                    }
                    
                    // Prepare batch for next individual token
                    llama_batch_clear(&batch)
                    llama_batch_add(&batch, sampledToken, currentPos, [0], true)
                    
                    if llama_decode(context, batch) != 0 {
                        break
                    }
                    
                    currentPos += 1
                    lastToken = sampledToken
                }
                
                continuation.finish()
                await MainActor.run {
                    self.isGenerating = false
                }
            }
        }
    }
    
    // Helper function for building batch structure
    private func llama_batch_add(_ batch: inout llama_batch, _ id: llama_token, _ pos: Int32, _ seq_ids: [Int32], _ logits: Bool) {
        batch.token[Int(batch.n_tokens)] = id
        batch.pos[Int(batch.n_tokens)] = pos
        batch.n_seq_id[Int(batch.n_tokens)] = Int32(seq_ids.count)
        for i in 0..<seq_ids.count {
            batch.seq_id[Int(batch.n_tokens)]![Int(i)] = seq_ids[i]
        }
        batch.logits[Int(batch.n_tokens)] = logits ? 1 : 0
        batch.n_tokens += 1
    }
    
    private func llama_batch_clear(_ batch: inout llama_batch) {
        batch.n_tokens = 0
    }
}`
  },
  {
    id: 'memory-manager',
    fileName: 'MemoryManager.swift',
    language: 'swift',
    path: 'App/Services/MemoryManager.swift',
    description: 'Manages saving string facts to memories.json and executing local LLM-powered chat summarizations.',
    code: `import Foundation

@Observable
final class MemoryManager {
    static let shared = MemoryManager()
    
    private let fileManager = FileManager.default
    
    private var memoriesURL: URL {
        let paths = fileManager.urls(for: .documentDirectory, in: .userDomainMask)
        return paths[0].appendingPathComponent("memories.json")
    }
    
    /// Loads saved memory list from memories.json
    func loadMemories() -> [String] {
        guard fileManager.fileExists(atPath: memoriesURL.path) else {
            return []
        }
        do {
            let data = try Data(contentsOf: memoriesURL)
            return try JSONDecoder().decode([String].self, from: data)
        } catch {
            print("MemoryManager: Error loading memories: \\(error.localizedDescription)")
            return []
        }
    }
    
    /// Appends a new summary string to the local memories.json file
    func saveMemory(_ memory: String) {
        var currentMemories = loadMemories()
        currentMemories.append(memory)
        
        do {
            let data = try JSONEncoder().encode(currentMemories)
            try data.write(to: memoriesURL, options: [.atomic, .completeFileProtection])
            print("MemoryManager: Saved memory blocks to memories.json")
        } catch {
            print("MemoryManager: Failed to save memories: \\(error.localizedDescription)")
        }
    }
    
    /// Summarizes the active chat history via local LLM model and saves to disk
    func summarizeChat(chatHistory: [Message], using llmService: LLMService) async -> String? {
        guard !chatHistory.isEmpty else { return nil }
        
        // 1. Format chat history
        var formattedHistory = ""
        for msg in chatHistory where msg.sender != .system {
            let role = msg.sender == .user ? "User" : "Assistant"
            formattedHistory += "\\(role): \\(msg.text)\\n"
        }
        
        let prompt = """
        Analyze this conversation transcript:
        ---
        \\(formattedHistory)
        ---
        Task: Summarize this conversation into a concise bulleted list of key facts and preferences. Keep it under 200 words.
        """
        
        let tokenStream = llmService.generateResponse(
            for: prompt,
            systemPrompt: "You are an expert memory compression routine. Generate a concise bulleted list of core facts and user preferences."
        )
        
        var summary = ""
        for await token in tokenStream {
            summary += token
        }
        
        let trimmed = summary.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmed.isEmpty {
            saveMemory(trimmed)
            return trimmed
        }
        return nil
    }
    
    func clearAll() {
        try? fileManager.removeItem(at: memoriesURL)
    }
}`
  },
  {
    id: 'viewmodel',
    fileName: 'ChatViewModel.swift',
    language: 'swift',
    path: 'App/ViewModels/ChatViewModel.swift',
    description: 'The MVVM coordinator. Exposes chat messages, loading state, and model manager observables directly to the SwiftUI View.',
    code: `import SwiftUI

struct Message: Identifiable, Equatable {
    let id = UUID()
    let sender: MessageSender
    var text: String
    let timestamp = Date()
}

enum MessageSender {
    case user
    case assistant
    case system
}

@Observable
@MainActor
final class ChatViewModel {
    var messages: [Message] = []
    var inputMessage = ""
    var selectedModelURL: URL?
    var activeModelName: String = "No Model Loaded"
    var isSavingMemory = false
    var showMemoryToast = false
    
    // Dependencies
    var modelManager = ModelManager.shared
    var llmService = LLMService()
    var memoryManager = MemoryManager.shared
    
    var isModelLoaded: Bool {
        llmService.isLoaded
    }
    
    var isGenerating: Bool {
        llmService.isGenerating
    }
    
    var statusMessage: String {
        llmService.statusMessage
    }
    
    /// Loads chosen GGUF model in the llama.cpp engine
    func loadModel() async {
        guard let selectedModelURL else { return }
        
        activeModelName = "Loading: \\(selectedModelURL.lastPathComponent)..."
        
        do {
            try await llmService.loadModel(at: selectedModelURL)
            activeModelName = selectedModelURL.lastPathComponent
            
            // Check for previous memories and prepend them to the starting greetings
            loadMemoriesAndGreet()
        } catch {
            activeModelName = "Failed to load model"
            messages.append(Message(
                sender: .system, 
                text: "Failed to initialize context: \\(error.localizedDescription)"
            ))
        }
    }
    
    /// Reads memories.json and configures greeting system prompt
    func loadMemoriesAndGreet() {
        let memories = memoryManager.loadMemories()
        
        if !memories.isEmpty {
            let bulletedMemories = memories.joined(separator: "\\n")
            let welcomeGreeting = """
            Welcome back! I see we were previously discussing some topics:
            \\(bulletedMemories)
            
            Ready to continue our local workflow in complete sandbox privacy.
            """
            messages.append(Message(sender: .assistant, text: welcomeGreeting))
        } else {
            messages.append(Message(
                sender: .system, 
                text: "Successfully loaded '\\(activeModelName)' into iPhone RAM with Metal enabled. No local memories found."
            ))
        }
    }
    
    /// Saves the current session to local memories.json file using local LLM summarization
    func saveCurrentSessionToMemory() async {
        guard !messages.isEmpty else { return }
        isSavingMemory = true
        
        messages.append(Message(sender: .system, text: "MemoryManager: Initiating local LLM summarization pipeline..."))
        
        if let summary = await memoryManager.summarizeChat(chatHistory: messages, using: llmService) {
            isSavingMemory = false
            showMemoryToast = true
            messages.append(Message(sender: .system, text: "MemoryManager: Summarized facts successfully committed to memories.json!"))
            
            // Auto hide toast after delay
            try? await Task.sleep(nanoseconds: 2_000_000_000)
            showMemoryToast = false
        } else {
            isSavingMemory = false
            messages.append(Message(sender: .system, text: "MemoryManager: Failed to compress or extract memory from current logs."))
        }
    }
    
    /// Triggers GGUF token generation and streams tokens character-by-character (streaming) to the View
    func sendMessage() {
        guard !inputMessage.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
        guard isModelLoaded else {
            messages.append(Message(sender: .system, text: "Error: Please load a model before sending a message."))
            return
        }
        
        let promptText = inputMessage
        inputMessage = ""
        
        // Append user prompt
        messages.append(Message(sender: .user, text: promptText))
        
        // Prepare assistant message bubble
        var assistantMessage = Message(sender: .assistant, text: "")
        messages.append(assistantMessage)
        let assistantIndex = messages.count - 1
        
        // Retrieve custom system prompt containing loaded memories
        let memories = memoryManager.loadMemories()
        var customSystemPrompt = "You are a helpful, local AI assistant on iPhone."
        if !memories.isEmpty {
            customSystemPrompt += "\\n\\nHere are some retrieved facts and preferences about the user from previous chats:\\n" + memories.joined(separator: "\\n")
        }
        
        // Retrieve asynchronous stream from llama.cpp service
        let tokenStream = llmService.generateResponse(for: promptText, systemPrompt: customSystemPrompt)
        
        Task {
            for await token in tokenStream {
                // Update UI stream in real-time
                messages[assistantIndex].text += token
            }
        }
    }
    
    func clearChat() {
        messages = []
        loadMemoriesAndGreet()
    }
}`
  },
  {
    id: 'view',
    fileName: 'ChatView.swift',
    language: 'swift',
    path: 'App/Views/ChatView.swift',
    description: 'An elegant, fluid SwiftUI interface incorporating file importing, model selection, and token streaming animation.',
    code: `import SwiftUI

struct ChatView: View {
    @State private var viewModel = ChatViewModel()
    @State private var showFilePicker = false
    
    var body: some View {
        NavigationStack {
            VStyle {
                // Model Management Header
                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        Image(systemName: "cpu")
                            .font(.title2)
                            .foregroundColor(.purple)
                        
                        Text("Local llama.cpp Engine")
                            .font(.headline)
                        
                        Spacer()
                        
                        // Status indicator
                        HStack(spacing: 6) {
                            Circle()
                                .fill(viewModel.isModelLoaded ? Color.green : Color.orange)
                                .frame(width: 8, height: 8)
                            Text(viewModel.isModelLoaded ? "Ready" : "No Model")
                                .font(.caption)
                                .fontWeight(.medium)
                        }
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(Color(.systemGray6))
                        .clipShape(Capsule())
                    }
                    
                    // Model Selector Dropdown & Import Button
                    HStack {
                        if viewModel.modelManager.availableModels.isEmpty {
                            Text("No GGUF models imported yet.")
                                .font(.footnote)
                                .foregroundColor(.secondary)
                        } else {
                            Picker("Model", selection: $viewModel.selectedModelURL) {
                                Text("Select a local model...").tag(URL?.none)
                                ForEach(viewModel.modelManager.availableModels, id: \\.self) { url in
                                    Text(url.lastPathComponent).tag(URL?.some(url))
                                }
                            }
                            .pickerStyle(.menu)
                            .tint(.purple)
                            .font(.footnote)
                            .disabled(viewModel.isGenerating)
                        }
                        
                        Spacer()
                        
                        Button {
                            showFilePicker = true
                        } label: {
                            Label("Import", systemImage: "doc.badge.plus")
                                .font(.footnote)
                                .fontWeight(.medium)
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.purple)
                        .disabled(viewModel.isGenerating)
                    }
                    
                    // Action Buttons for Loading Models
                    if let _ = viewModel.selectedModelURL, !viewModel.isModelLoaded {
                        Button {
                            Task {
                                await viewModel.loadModel()
                            }
                        } label: {
                            Text("Load Model into Memory")
                                .font(.subheadline)
                                .fontWeight(.semibold)
                                .frame(maxWidth: .infinity)
                                .padding(10)
                        }
                        .buttonStyle(.bordered)
                        .tint(.green)
                        .padding(.top, 4)
                    }
                }
                .padding()
                .background(Color(.secondarySystemBackground))
                .cornerRadius(12)
                .padding(.horizontal)
                
                // Active Model Diagnostic Status
                HStack {
                    Text("Device Memory Status: A17 Pro GPU Metal")
                        .font(.caption2)
                        .foregroundColor(.secondary)
                    Spacer()
                    Text(viewModel.statusMessage)
                        .font(.caption2)
                        .fontWeight(.bold)
                        .foregroundColor(.purple)
                }
                .padding(.horizontal, 24)
                .padding(.top, 4)
                
                // Chat Message Stream
                ScrollViewReader { proxy in
                    ScrollView {
                        LazyVStack(spacing: 12) {
                            if viewModel.messages.isEmpty {
                                VStack(spacing: 12) {
                                    Image(systemName: "bubble.left.and.bubble.right.fill")
                                        .font(.system(size: 40))
                                        .foregroundColor(.purple.opacity(0.4))
                                        .padding(.top, 80)
                                    Text("Local iPhone Chat")
                                        .font(.title3)
                                        .fontWeight(.semibold)
                                    Text("Load an imported GGUF model from the menu above to start real-time, fully offline, and highly private inference.")
                                        .font(.subheadline)
                                        .foregroundColor(.secondary)
                                        .multilineTextAlignment(.center)
                                        .padding(.horizontal, 40)
                                }
                            } else {
                                ForEach(viewModel.messages) { message in
                                    messageBubble(for: message)
                                }
                            }
                        }
                        .padding()
                    }
                    .onChange(of: viewModel.messages.count) {
                        if let lastMessage = viewModel.messages.last {
                            withAnimation {
                                proxy.scrollTo(lastMessage.id, anchor: .bottom)
                            }
                        }
                    }
                }
                
                Divider()
                
                // User input panel
                HStack(spacing: 10) {
                    TextField("Ask local model...", text: $viewModel.inputMessage, axis: .vertical)
                        .padding(12)
                        .background(Color(.systemGray6))
                        .cornerRadius(20)
                        .lineLimit(1...5)
                        .disabled(!viewModel.isModelLoaded || viewModel.isGenerating)
                    
                    Button {
                        viewModel.sendMessage()
                    } label: {
                        Image(systemName: viewModel.isGenerating ? "ellipsis.bubble.fill" : "antenna.radiowaves.left.and.right")
                            .font(.system(size: 28))
                            .foregroundColor(viewModel.isModelLoaded && !viewModel.inputMessage.isEmpty ? .purple : .secondary)
                    }
                    .disabled(!viewModel.isModelLoaded || viewModel.isGenerating || viewModel.inputMessage.isEmpty)
                }
                .padding()
            }
            .navigationTitle("SwiftLlama")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button {
                        Task {
                            await viewModel.saveCurrentSessionToMemory()
                        }
                    } label: {
                        HStack(spacing: 4) {
                            Image(systemName: "brain.head.profile")
                            if viewModel.isSavingMemory {
                                ProgressView()
                                    .scaleEffect(0.7)
                            } else {
                                Text("Save Memory")
                                    .font(.caption2)
                                    .fontWeight(.medium)
                            }
                        }
                        .foregroundColor(.purple)
                    }
                    .disabled(viewModel.messages.isEmpty || viewModel.isGenerating || viewModel.isSavingMemory)
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button(role: .destructive) {
                        viewModel.clearChat()
                    } label: {
                        Image(systemName: "trash")
                            .foregroundColor(.red)
                    }
                    .disabled(viewModel.messages.isEmpty)
                }
            }
            .overlay {
                if viewModel.showMemoryToast {
                    VStack {
                        Image(systemName: "brain.head.profile.fill")
                            .font(.largeTitle)
                            .foregroundColor(.green)
                            .padding(.bottom, 4)
                        Text("Memory Saved")
                            .font(.headline)
                        Text("Summarized facts written to memories.json")
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }
                    .padding()
                    .background(Color(.systemBackground))
                    .cornerRadius(12)
                    .shadow(radius: 8)
                    .transition(.scale.combined(with: .opacity))
                }
            }
            .sheet(isPresented: $showFilePicker) {
                GGUFDocumentPicker { selectedURL in
                    viewModel.modelManager.importModel(from: selectedURL)
                }
            }
            .sensoryFeedback(.impact(flexibility: .solid), trigger: viewModel.messages.count)
        }
    }
    
    // Bubble UI Builder
    @ViewBuilder
    private func messageBubble(for message: Message) -> some View {
        HStack {
            if message.sender == .user {
                Spacer()
                Text(message.text)
                    .padding(12)
                    .background(Color.purple)
                    .foregroundColor(.white)
                    .cornerRadius(16, corners: [.topLeft, .topRight, .bottomLeft])
            } else if message.sender == .assistant {
                Text(message.text.isEmpty ? "Thinking..." : message.text)
                    .padding(12)
                    .background(Color(.systemGray5))
                    .foregroundColor(.primary)
                    .cornerRadius(16, corners: [.topLeft, .topRight, .bottomRight])
                Spacer()
            } else {
                // System logs
                Text(message.text)
                    .font(.caption)
                    .foregroundColor(.secondary)
                    .padding(8)
                    .background(Color(.systemGray6))
                    .cornerRadius(8)
                    .frame(maxWidth: .infinity, alignment: .center)
            }
        }
        .id(message.id)
    }
}

// Helper view modifier for custom corner radius
extension View {
    func cornerRadius(_ radius: CGFloat, corners: UIRectCorner) -> some View {
        clipShape(RoundedCorner(radius: radius, corners: corners))
    }
}

struct RoundedCorner: Shape {
    var radius: CGFloat = .infinity
    var corners: UIRectCorner = .allCorners

    func path(in rect: CGRect) -> Path {
        let path = UIBezierPath(roundedRect: rect, byRoundingCorners: corners, cornerRadii: CGSize(width: radius, height: radius))
        return Path(path.cgPath)
    }
}
`
  }
];
