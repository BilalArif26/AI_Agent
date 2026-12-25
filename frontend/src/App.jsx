import React, { useCallback, useEffect, useState } from "react";
import AuthModal from "./components/AuthModal";
import ChatInput from "./components/ChatInput";
import GenerateModal from "./components/GenerateModal";
import GuestUploadModal from "./components/GuestUploadModal";
import MessageList from "./components/MessageList";
import ProfileModal from "./components/ProfileModal";
import Sidebar from "./components/Sidebar";
import Toast from "./components/Toast";
import TopBar from "./components/TopBar";
import WelcomeScreen from "./components/WelcomeScreen";
import { useAuth } from "./context/AuthContext";
import { useUsageLimit } from "./hooks/useUsageLimit";
import { api } from "./services/api";
import { triggerBlobDownload } from "./utils/formatters";

const MAX_ATTACHMENTS = 5;

export default function App() {
  const { isAuthenticated, accessToken, profile } = useAuth();
  const { usage, secondsLeft, applyUsage, refreshUsage } = useUsageLimit(
    accessToken,
    isAuthenticated
  );

  // Layout state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Models state
  const [models, setModels] = useState([]);
  const [selectedModelId, setSelectedModelId] = useState("gemini-3.8-flash");

  // Chat state
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [attachedFiles, setAttachedFiles] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [welcomeSeed, setWelcomeSeed] = useState(0);

  // Modals & notifications
  const [authModal, setAuthModal] = useState({ open: false, mode: "login" });
  const [guestModal, setGuestModal] = useState({
    open: false,
    title: "Sign in to upload files",
    description:
      "File uploads, mobile camera capture, chat history, and document generation are available to registered users. Sign in or create a free account to continue.",
  });
  const [generatorModal, setGeneratorModal] = useState({ open: false, tab: "pdf" });
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "info") => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  // Fetch models catalog (refreshes when auth changes so tier locks reflect server truth)
  useEffect(() => {
    let active = true;
    api
      .getModels(accessToken)
      .then((data) => {
        if (!active) return;
        const list = data?.models || [];
        setModels(list);
        if (list.length > 0) {
          setSelectedModelId((prev) => {
            const existing = list.find((m) => m.id === prev && !m.locked);
            return existing ? existing.id : data.default_model_id || list[0].id;
          });
        }
      })
      .catch(() => {
        // Backend may still be booting
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  // Load recent chats when authenticated
  const loadChats = useCallback(async () => {
    if (!isAuthenticated || !accessToken) {
      setChats([]);
      return;
    }
    try {
      const data = await api.listChats(accessToken);
      setChats(data?.chats || []);
    } catch {
      // ignore initial error when Supabase isn't configured yet
    }
  }, [isAuthenticated, accessToken]);

  useEffect(() => {
    if (isAuthenticated) {
      loadChats();
    } else {
      setChats([]);
      setActiveChatId(null);
      setMessages([]);
      setAttachedFiles([]);
    }
  }, [isAuthenticated, loadChats]);

  const handleNewChat = () => {
    setActiveChatId(null);
    setMessages([]);
    setInput("");
    setAttachedFiles([]);
    setWelcomeSeed((s) => s + 1);
  };

  const handleSelectChat = async (chatId) => {
    if (!accessToken) return;
    try {
      const data = await api.getChat(accessToken, chatId);
      setActiveChatId(chatId);
      setMessages(data?.messages || []);
      if (data?.chat?.model_id) {
        const match = models.find((m) => m.id === data.chat.model_id && !m.locked);
        if (match) setSelectedModelId(match.id);
      }
    } catch (err) {
      showToast(err.message || "Could not load conversation.", "error");
    }
  };

  const handleDeleteChat = async (chatId) => {
    if (!accessToken) return;
    try {
      await api.deleteChat(accessToken, chatId);
      setChats((prev) => prev.filter((c) => c.id !== chatId));
      if (activeChatId === chatId) handleNewChat();
      showToast("Conversation deleted.", "success");
    } catch (err) {
      showToast(err.message || "Failed to delete conversation.", "error");
    }
  };

  const handleAddFiles = (files) => {
    setAttachedFiles((prev) => {
      const merged = [...prev, ...files];
      if (merged.length > MAX_ATTACHMENTS) {
        showToast(`Maximum ${MAX_ATTACHMENTS} files per message.`, "error");
        return merged.slice(0, MAX_ATTACHMENTS);
      }
      return merged;
    });
  };

  const handleRemoveFile = (index) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed && attachedFiles.length === 0) return;

    if (!isAuthenticated || !accessToken) {
      setGuestModal({
        open: true,
        title: "Sign in to start chatting",
        description:
          "Create a free account or sign in to chat with Gemini and Groq, save history, upload files, and track your 20 requests per 3-hour quota.",
      });
      return;
    }

    if (usage?.is_exhausted) {
      showToast(
        "Usage limit reached (20 requests / 3 hours). Please wait for the reset countdown.",
        "error"
      );
      return;
    }

    const tempId = `temp-${Date.now()}`;
    const optimisticUserMsg = {
      id: tempId,
      role: "user",
      content: trimmed || `Uploaded ${attachedFiles.length} file(s) for analysis.`,
      attachments: attachedFiles.map((f) => ({
        filename: f.name,
        size_bytes: f.size,
        kind: f.type?.startsWith("image/") ? "image" : "document",
      })),
    };

    const filesToSend = [...attachedFiles];
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setInput("");
    setAttachedFiles([]);
    setIsSending(true);

    try {
      const data = await api.sendMessage(accessToken, {
        message: trimmed,
        modelId: selectedModelId,
        conversationId: activeChatId,
        files: filesToSend,
      });

      if (data?.conversation) {
        setActiveChatId(data.conversation.id);
        setChats((prev) => {
          const rest = prev.filter((c) => c.id !== data.conversation.id);
          return [data.conversation, ...rest];
        });
      }

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempId),
        data.user_message,
        data.assistant_message,
      ]);

      if (data?.usage) {
        applyUsage(data.usage);
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setInput(trimmed);
      setAttachedFiles(filesToSend);
      if (err?.payload?.usage) {
        applyUsage(err.payload.usage);
      }
      showToast(err.message || "Failed to send message.", "error");
    } finally {
      setIsSending(false);
    }
  };

  const handleExportMessage = async (format, content) => {
    if (!isAuthenticated || !accessToken) {
      setGuestModal({
        open: true,
        title: "Sign in to export documents",
        description: "Sign in to download AI responses as real PDF or Word documents.",
      });
      return;
    }
    try {
      const payload = {
        title: "NovaChat AI Response",
        subtitle: `Exported with ${selectedModel?.name || selectedModelId}`,
        content,
        draft_with_ai: false,
      };
      const { blob, filename } =
        format === "pdf"
          ? await api.generatePdf(accessToken, payload)
          : await api.generateDocx(accessToken, payload);
      triggerBlobDownload(blob, filename);
      showToast(`Downloaded ${filename}`, "success");
    } catch (err) {
      showToast(err.message || "Export failed.", "error");
    }
  };

  const openGeneratorGated = (tab) => {
    if (!isAuthenticated) {
      setGuestModal({
        open: true,
        title: "Sign in to generate files",
        description:
          "Sign in to create and download real PDF reports, Word documents, and AI-generated images.",
      });
      return;
    }
    setGeneratorModal({ open: true, tab });
  };

  const selectedModel = models.find((m) => m.id === selectedModelId) || null;
  const displayName = isAuthenticated ? profile?.full_name || "User" : "Guest";

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#131314] text-[#E3E3E3]">
      {/* Fixed-height collapsible sidebar */}
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileSidebarOpen}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        isAuthenticated={isAuthenticated}
        profile={profile}
        chats={chats}
        activeChatId={activeChatId}
        onNewChat={handleNewChat}
        onSelectChat={handleSelectChat}
        onDeleteChat={handleDeleteChat}
        onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
        onOpenProfile={() => setProfileModalOpen(true)}
        onOpenGenerator={openGeneratorGated}
        usage={usage}
        secondsLeft={secondsLeft}
      />

      {/* Main chat column */}
      <div className="flex h-screen min-w-0 flex-1 flex-col">
        <TopBar
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
          isAuthenticated={isAuthenticated}
          profile={profile}
          activeModelName={selectedModel?.name}
          usage={usage}
          secondsLeft={secondsLeft}
          onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
          onOpenProfile={() => setProfileModalOpen(true)}
        />

        {/* Scrollable chat viewport */}
        <main className="custom-scroll min-h-0 flex-1 overflow-y-auto">
          {messages.length === 0 ? (
            <WelcomeScreen
              displayName={displayName}
              welcomeSeed={welcomeSeed}
              onSelectPrompt={(prompt) => setInput(prompt)}
              onOpenGenerator={openGeneratorGated}
            />
          ) : (
            <MessageList
              messages={messages}
              isSending={isSending}
              onExportMessage={handleExportMessage}
            />
          )}
        </main>

        {/* Bottom Gemini-inspired input */}
        <div className="shrink-0 bg-gradient-to-t from-[#131314] via-[#131314] to-transparent">
          <ChatInput
            value={input}
            onChange={setInput}
            onSend={handleSend}
            disabled={isAuthenticated && usage?.is_exhausted}
            isSending={isSending}
            isAuthenticated={isAuthenticated}
            onGuestUploadBlocked={() =>
              setGuestModal({
                open: true,
                title: "Sign in to upload files",
                description:
                  "File uploads (Images, PDF, DOC, DOCX, TXT), mobile camera capture, and AI generators require an account. Sign in to continue.",
              })
            }
            models={models}
            selectedModelId={selectedModelId}
            onSelectModel={setSelectedModelId}
            onLockedModelClick={(model) =>
              showToast(
                `${model.name} is a Pro plan model and is locked on the Free tier.`,
                "info"
              )
            }
            attachedFiles={attachedFiles}
            onAddFiles={handleAddFiles}
            onRemoveFile={handleRemoveFile}
            onOpenGenerator={openGeneratorGated}
            onError={(msg) => showToast(msg, "error")}
          />
        </div>
      </div>

      {/* Modals */}
      <AuthModal
        isOpen={authModal.open}
        initialMode={authModal.mode}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
        onSuccess={(msg) => showToast(msg, "success")}
      />

      <GuestUploadModal
        isOpen={guestModal.open}
        title={guestModal.title}
        description={guestModal.description}
        onClose={() => setGuestModal((prev) => ({ ...prev, open: false }))}
        onLogin={() => {
          setGuestModal((prev) => ({ ...prev, open: false }));
          setAuthModal({ open: true, mode: "login" });
        }}
        onSignUp={() => {
          setGuestModal((prev) => ({ ...prev, open: false }));
          setAuthModal({ open: true, mode: "signup" });
        }}
      />

      <GenerateModal
        isOpen={generatorModal.open}
        initialTab={generatorModal.tab}
        accessToken={accessToken}
        selectedModelId={selectedModelId}
        conversationId={activeChatId}
        onClose={() => setGeneratorModal((prev) => ({ ...prev, open: false }))}
        onSuccess={(msg) => showToast(msg, "success")}
        onError={(msg) => showToast(msg, "error")}
        onUsageRefresh={refreshUsage}
      />

      <ProfileModal
        isOpen={profileModalOpen}
        usage={usage}
        secondsLeft={secondsLeft}
        onClose={() => setProfileModalOpen(false)}
        onSuccess={(msg) => showToast(msg, "success")}
        onError={(msg) => showToast(msg, "error")}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
