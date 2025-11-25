import mongoose from "mongoose";

const callHistorySchema = new mongoose.Schema(
    {
        id: {
            type: String,
            required: true,
            unique: true,
            index: true
        },
        agent_id: {
            type: String,
            required: true,
            index: true
        },
        agent_name: {
            type: String,
            required: true,
            index: true
        },
        created_at: {
            type: Date,
            required: true,
            index: true
        },
        conversation_duration: {
            type: Number,
            required: true,
            default: 0
        },
        total_cost: {
            type: Number,
            required: true,
            default: 0
        },
        transcript: {
            type: String,
            required: false,
            default: ""
        },
        status: {
            type: String,
            required: true,
            enum: ["completed", "call-disconnected", "failed", "in-progress", "pending"],
            index: true
        },
        summary: {
            type: String,
            required: false,
            default: null
        },
        user_number: {
            type: String,
            required: true,
            index: true
        },
        agent_number: {
            type: String,
            required: true
        },
        telephony_data: {
            type: mongoose.Schema.Types.Mixed,
            required: true,
            default: {}
        },
        recording_url: {
            type: String,
            required: false,
            default: ""
        },
        call_type: {
            type: String,
            required: false,
            enum: ["inbound", "outbound"],
            default: "outbound"
        },
        hangup_by: {
            type: String,
            required: false,
            default: null
        }
    },
    {
        timestamps: true // This adds createdAt and updatedAt automatically
    }
);

// Index for better query performance
callHistorySchema.index({ agent_id: 1, created_at: -1 });
callHistorySchema.index({ user_number: 1, created_at: -1 });
callHistorySchema.index({ status: 1, created_at: -1 });

const CallHistory = mongoose.model("CallHistory", callHistorySchema);

export default CallHistory;