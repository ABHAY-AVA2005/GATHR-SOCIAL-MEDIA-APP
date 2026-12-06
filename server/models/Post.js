// Describes the database fields saved for posts and comments.
// User records also store a copy of each post so profile pages can load them directly.
import mongoose from "mongoose";
const CommentsSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
    },
    comment: {
      type: String,
      required: true,
    },
  },
  { timestamps:true }
);
export const PostSchema = new mongoose.Schema(
  {
      userId: {
        type: String,
        required: true,
      },
      desc: {
        type: String,
        max: 500,
      },
      altText: {
        type: String,
        maxlength: 300,
        default: "",
      },
      img: {
        type: String,
      },
      likes: {
        type: Map,
        of: Boolean,
      },
      comments: {
        type: Array,
        default: [],
      },
      location:{
        type: String,
        default: "",
      }
    },
    { timestamps: true }
);

PostSchema.index({ userId: 1, createdAt: -1 });
PostSchema.index({ createdAt: -1 });

export const Post = mongoose.model("Post", PostSchema);
export const Comment = mongoose.model("Comment", CommentsSchema);

