// Refreshes the signed-in member's inbox and marks returned notifications as read.
// Follow requests remain explicit actions; opening a notification only navigates to its target.
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import NavBar from "../../components/navBar/navBar";
import "./notificationsPage.css";
import trackAnalyticsEvent from "../../utils/trackAnalyticsEvent";

const notificationText = {
    follow: "started following you",
    follow_request: "requested to follow you",
    follow_accepted: "accepted your follow request",
    like: "liked your post",
    comment: "commented on your post",
    message: "sent you a message",
};

export default function NotificationsPage() {
    const user = useSelector((state) => state.user);
    const token = useSelector((state) => state.token);
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [accepting, setAccepting] = useState("");

    useEffect(() => {
        let cancelled = false;
        let timer;
        const loadNotifications = async () => {
            try {
                const response = await axios.get(`${process.env.REACT_APP_SERVER}/notifications`, {
                    headers: { Authorization: `GATHR ${token}` },
                });
                if (!cancelled) {
                    setNotifications(response.data.notifications);
                    setError("");
                    if (response.data.unreadCount > 0) {
                        // Persist the read state first so it remains consistent across devices.
                        // Then mirror that server result locally without waiting for another poll.
                        await axios.patch(`${process.env.REACT_APP_SERVER}/notifications/read`, null, {
                            headers: { Authorization: `GATHR ${token}` },
                        });
                        if (!cancelled) {
                            setNotifications((current) => current.map((notification) => ({
                                ...notification,
                                readAt: notification.readAt || new Date().toISOString(),
                            })));
                        }
                    }
                }
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || "Unable to load notifications.");
            } finally {
                if (!cancelled) setLoading(false);
            }
            if (!cancelled) timer = setTimeout(loadNotifications, 30000);
        };
        loadNotifications();
        trackAnalyticsEvent(user?.analyticsConsent, token, "notifications_viewed");
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [token, user?.analyticsConsent]);

    const acceptFollowRequest = async (notification) => {
        setAccepting(notification._id);
        setError("");
        try {
            await axios.patch(
                `${process.env.REACT_APP_SERVER}/users/acceptrequest/${user.id}/${notification.actor._id}`,
                {},
                { headers: { Authorization: `GATHR ${token}` } },
            );
            setNotifications((current) => current.filter((entry) => entry._id !== notification._id));
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to accept follow request.");
        } finally {
            setAccepting("");
        }
    };

    const openNotification = (notification) => {
        if (notification.type === "message") {
            navigate(`/messages/${notification.actor._id}`);
        } else if (["like", "comment"].includes(notification.type) && notification.entityId) {
            navigate(`/posts/${notification.entityId}`);
        } else {
            navigate(`/profile/${notification.actor.username}`);
        }
    };

    return (
        <div className="notificationsPage">
            <NavBar/>
            <main className="notificationsContent">
                <h1>Notifications</h1>
                {error && <p role="alert">{error}</p>}
                {loading && <p>Loading notifications...</p>}
                {!loading && !error && notifications.length === 0 && <p>You're all caught up.</p>}
                <div className="notificationList">
                    {notifications.map((notification) => (
                        <article className={`notificationItem${notification.readAt ? "" : " unread"}`} key={notification._id}>
                            <button type="button" className="notificationOpen" onClick={() => openNotification(notification)}>
                                <img src={notification.actor?.profilePhoto || ""} alt=""/>
                                <span>
                                    <strong>{notification.actor?.username || "A member"}</strong>{" "}
                                    {notificationText[notification.type] || "interacted with you"}
                                    <time dateTime={notification.createdAt}>{new Date(notification.createdAt).toLocaleString()}</time>
                                </span>
                            </button>
                            {notification.type === "follow_request" && (
                                <button
                                    type="button"
                                    className="acceptFollowRequest"
                                    disabled={accepting === notification._id}
                                    onClick={() => acceptFollowRequest(notification)}
                                >
                                    {accepting === notification._id ? "Accepting..." : "Accept"}
                                </button>
                            )}
                        </article>
                    ))}
                </div>
            </main>
        </div>
    );
}
