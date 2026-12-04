// Stores direct message content with sender/recipient references and a bounded text length.
// Mutual-follow and block authorization is enforced by the messaging controller on every request.
import mongoose from "mongoose";

const MessageSchema = new mongoose.Schema({
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    recipient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    text: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000,
    },
    readAt: {
        type: Date,
        default: null,
    },
}, { timestamps: true });

MessageSchema.index({ sender: 1, recipient: 1, createdAt: -1 });
MessageSchema.index({ recipient: 1, readAt: 1 });

export const Message = mongoose.model("Message", MessageSchema);
