// Loads private conversations and message threads, then polls them while this page is active.
// Gemini reply suggestions use only the member's draft and never receive conversation history.
import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import NavBar from "../../components/navBar/navBar";
import "./messagesPage.css";
import trackAnalyticsEvent from "../../utils/trackAnalyticsEvent";
import geminiRequest from "../../utils/geminiRequest";
import TranslationControl from "../../components/translationControl/translationControl";

export default function MessagesPage() {
    const { userId: selectedUserId } = useParams();
    const user = useSelector((state) => state.user);
    const token = useSelector((state) => state.token);
    const navigate = useNavigate();
    const [conversations, setConversations] = useState([]);
    const [messages, setMessages] = useState([]);
    const [draft, setDraft] = useState("");
    const [error, setError] = useState("");
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [sending, setSending] = useState(false);
    const [replySuggestions, setReplySuggestions] = useState([]);
    const [replyLoading, setReplyLoading] = useState(false);
    const messageListRef = useRef(null);

    const loadConversations = useCallback(async () => {
        try {
            const response = await axios.get(`${process.env.REACT_APP_SERVER}/messages/conversations`, {
                headers: { Authorization: `GATHR ${token}` },
            });
            setConversations(response.data);
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to load conversations.");
        }
    }, [token]);

    useEffect(() => {
        let cancelled = false;
        let timer;
        const pollConversations = async () => {
            try {
                const response = await axios.get(`${process.env.REACT_APP_SERVER}/messages/conversations`, {
                    headers: { Authorization: `GATHR ${token}` },
                });
                if (!cancelled) {
                    setConversations(response.data);
                    setError("");
                }
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || "Unable to load conversations.");
            }
            // Schedule the next request only after this one settles, avoiding overlapping polls.
            if (!cancelled) timer = setTimeout(pollConversations, 15000);
        };
        pollConversations();
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [token]);

    const loadMessages = useCallback(async () => {
        if (!selectedUserId) {
            setMessages([]);
            return;
        }
        try {
            const response = await axios.get(`${process.env.REACT_APP_SERVER}/messages/${selectedUserId}`, {
                headers: { Authorization: `GATHR ${token}` },
            });
            setMessages(response.data);
            setConversations((current) => current.map((conversation) =>
                String(conversation.user._id) === String(selectedUserId)
                    ? { ...conversation, unreadCount: 0 }
                    : conversation
            ));
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to load this conversation.");
        } finally {
            setLoadingMessages(false);
        }
    }, [selectedUserId, token]);

    useEffect(() => {
        let cancelled = false;
        let timer;
        if (!selectedUserId) {
            setMessages([]);
            return undefined;
        }
        setLoadingMessages(true);
        const pollMessages = async () => {
            let shouldRetry = true;
            try {
                const response = await axios.get(`${process.env.REACT_APP_SERVER}/messages/${selectedUserId}`, {
                    headers: { Authorization: `GATHR ${token}` },
                });
                if (!cancelled) {
                    setMessages(response.data);
                    setConversations((current) => current.map((conversation) =>
                        String(conversation.user._id) === String(selectedUserId)
                            ? { ...conversation, unreadCount: 0 }
                            : conversation
                    ));
                    setError("");
                }
            } catch (requestError) {
                if (!cancelled) {
                    setError(requestError.response?.data?.message || "Unable to load this conversation.");
                    // Stop retrying when access is denied or the conversation no longer exists.
                    // Other failures may be temporary, so the poll loop retries them.
                    shouldRetry = ![400, 403, 404].includes(requestError.response?.status);
                }
            } finally {
                if (!cancelled) setLoadingMessages(false);
            }
            // Schedule another poll only after this request settles, and only while this thread is active.
            // Cleanup flips the flag so navigation cannot cause stale updates or orphaned timers.
            if (!cancelled && shouldRetry) timer = setTimeout(pollMessages, 4000);
        };
        pollMessages();
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [selectedUserId, token]);

    useEffect(() => {
        if (messageListRef.current) {
            messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
        }
    }, [messages]);

    const sendMessage = async (event) => {
        event.preventDefault();
        const text = draft.trim();
        if (!text || sending) return;
        setSending(true);
        setError("");
        try {
            await axios.post(
                `${process.env.REACT_APP_SERVER}/messages/${selectedUserId}`,
                { text },
                { headers: { Authorization: `GATHR ${token}` } },
            );
            trackAnalyticsEvent(user?.analyticsConsent, token, "message_sent");
            setDraft("");
            await Promise.all([loadMessages(), loadConversations()]);
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to send message.");
        } finally {
            setSending(false);
        }
    };

    const suggestDraftReplies = async () => {
        if (!draft.trim()) {
            setError("Write a draft first. Gemini only receives your draft, not this conversation.");
            return;
        }
        setReplyLoading(true);
        setError("");
        try {
            const result = await geminiRequest(token, "reply", { draft: draft.trim(), tone: "warm" });
            setReplySuggestions(result.suggestions);
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to suggest reply wording.");
        } finally {
            setReplyLoading(false);
        }
    };

    const selectedConversation = conversations.find((conversation) =>
        String(conversation.user._id) === String(selectedUserId)
    );

    return (
        <div className="messagesPage">
            <NavBar/>
            <main className={`messagesLayout${selectedUserId ? " hasSelected" : ""}`}>
                <aside className="conversationList" aria-label="Conversations">
                    <h1>Messages</h1>
                    {error && !selectedUserId && <p role="alert">{error}</p>}
                    {conversations.length === 0 && <p className="emptyConversations">Chat with people who follow you back to start a conversation.</p>}
                    {conversations.map((conversation) => (
                        <button
                            type="button"
                            className={`conversationItem${String(conversation.user._id) === String(selectedUserId) ? " selected" : ""}`}
                            key={conversation.user._id}
                            onClick={() => navigate(`/messages/${conversation.user._id}`)}
                        >
                            <img src={conversation.user.profilePhoto} alt=""/>
                            <span className="conversationDetails">
                                <strong>{conversation.user.username}</strong>
                                <span>{conversation.lastMessage?.text || "Start a conversation"}</span>
                            </span>
                            {conversation.unreadCount > 0 && <span className="unreadCount" aria-label={`${conversation.unreadCount} unread messages`}>{conversation.unreadCount}</span>}
                        </button>
                    ))}
                </aside>
                <section className="messageThread" aria-label="Message thread">
                    {selectedConversation ? (
                        <>
                            <header className="messageThreadHeader">
                                <button type="button" className="threadBack" onClick={() => navigate("/messages")}>Back</button>
                                <img src={selectedConversation.user.profilePhoto} alt=""/>
                                <h2>{selectedConversation.user.username}</h2>
                            </header>
                            <div className="messageList" ref={messageListRef} role="log" aria-label="Conversation messages" aria-relevant="additions">
                                {error && <p role="alert">{error}</p>}
                                {loadingMessages && messages.length === 0 && <p>Loading messages...</p>}
                                {messages.map((message) => (
                                    <div
                                        className={`messageBubble${String(message.sender) === String(user.id) ? " own" : ""}`}
                                        key={message._id}
                                    >
                                        {message.text}
                                        <TranslationControl text={message.text}/>
                                    </div>
                                ))}
                            </div>
                            <form className="messageComposer" onSubmit={sendMessage}>
                                <label className="srOnly" htmlFor="message-draft">Write a message</label>
                                <textarea
                                    id="message-draft"
                                    value={draft}
                                    maxLength={2000}
                                    onChange={(event) => setDraft(event.target.value)}
                                    placeholder="Write a message"
                                    required
                                />
                                <button
                                    type="button"
                                    className="suggestReplyButton"
                                    onClick={suggestDraftReplies}
                                    disabled={!draft.trim() || replyLoading}
                                >
                                    {replyLoading ? "Suggesting..." : "Suggest wording"}
                                </button>
                                <button type="submit" disabled={!draft.trim() || sending}>{sending ? "Sending…" : "Send"}</button>
                            </form>
                            <p className="replyPrivacyNote">Suggestions use only your draft, not the conversation. Nothing is sent automatically.</p>
                            {replySuggestions.length > 0 && (
                                <div className="replySuggestions" aria-label="Suggested reply drafts">
                                    {replySuggestions.map((suggestion, index) => (
                                        <button type="button" key={`${index}-${suggestion}`} onClick={() => setDraft(suggestion)}>
                                            Use: {suggestion}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="noConversationSelected">
                            <h2>Your messages</h2>
                            <p>Select a mutual follower to start a private conversation.</p>
                            {selectedUserId && <button type="button" className="threadBack" onClick={() => navigate("/messages")}>Back to conversations</button>}
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}
