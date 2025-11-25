import asyncHandler from "../utils/asyncHandler.js";
import apiResponse from "../utils/apiResponse.js";
import apiError from "../utils/apiError.js";
import CallHistory from "../models/call.history.model.js";
import CalledPhone from "../models/called.phone.model.js";
import axios from "axios";
import dotenv from "dotenv";
dotenv.config({
    path: ".env"
});

// Agent ID to Agent Name mapping
const AGENT_MAPPING = {
    "4f3343b6-93eb-4e64-9268-bc2f70eb677f": "Hindi Agent",
    "140dd6bd-90a3-4e8a-9361-1612314a5a98": "Marathi Agent",
    "0adb27da-eaff-4e93-ba43-9e01a055b61e": "Gujarati Agent"
};

// Allowed agent IDs
const ALLOWED_AGENT_IDS = Object.keys(AGENT_MAPPING);

export const webhook = asyncHandler(async (req, res) => {
    console.log("Webhook received - req.body:", JSON.stringify(req.body, null, 2));
    console.log("Webhook status:", req.body?.status);
    console.log("Webhook agent_id:", req.body?.agent_id);
    
    const webhookData = req.body;
    
    // Check if status is "completed" or "call-disconnected"
    if (webhookData?.status === "completed" || webhookData?.status === "call-disconnected") {
        console.log("Status is completed or call-disconnected, proceeding to store...");
        // Check if agent_id is in allowed list
        const agentId = webhookData?.agent_id;
        
        console.log("Received agent_id:", agentId);
        console.log("Allowed agent IDs:", ALLOWED_AGENT_IDS);
        console.log("Is agent_id in allowed list?", ALLOWED_AGENT_IDS.includes(agentId));
        
        if (!agentId || !ALLOWED_AGENT_IDS.includes(agentId)) {
            console.log("Agent ID not in allowed list or missing:", agentId);
            console.log("Allowed IDs are:", ALLOWED_AGENT_IDS);
            return res.status(200).json(
                new apiResponse(200, "Webhook received", { 
                    status: webhookData?.status || "unknown",
                    message: "Agent ID not in allowed list, data not stored",
                    received_agent_id: agentId,
                    allowed_agent_ids: ALLOWED_AGENT_IDS
                })
            );
        }
        
        console.log("Agent ID validated successfully:", agentId);
        
        // Get user_number for validation
        const userNumber = webhookData?.user_number;
        if (!userNumber) {
            console.log("User number missing in webhook data");
            return res.status(200).json(
                new apiResponse(200, "Webhook received", { 
                    status: webhookData?.status || "unknown",
                    message: "User number missing, data not stored"
                })
            );
        }
        
        // Store all calls - removed phone number filtering to show all call history
        try {
            // Extract telephony_data with fallback
            const telephonyData = webhookData?.telephony_data || {};
            
            // Extract recording_url, call_type, and hangup_by from telephony_data
            const recordingUrl = telephonyData?.recording_url || "";
            const callType = telephonyData?.call_type || "outbound";
            const hangupBy = telephonyData?.hangup_by || null;
            
            // Map agent_id to agent_name
            const agentName = AGENT_MAPPING[agentId] || "Unknown Agent";
            
            // Prepare call history data with fallback values
            const callHistoryData = {
                id: webhookData?.id || null,
                agent_id: agentId,
                agent_name: agentName,
                created_at: new Date(), // Use current time when creating entry in our DB
                conversation_duration: webhookData?.conversation_duration 
                    ? parseFloat(webhookData.conversation_duration) 
                    : 0,
                total_cost: webhookData?.total_cost 
                    ? parseFloat(webhookData.total_cost) 
                    : 0,
                transcript: webhookData?.transcript || "",
                status: webhookData?.status || "completed",
                summary: webhookData?.summary || null,
                user_number: webhookData?.user_number || "",
                agent_number: webhookData?.agent_number || "",
                telephony_data: telephonyData,
                recording_url: recordingUrl,
                call_type: callType,
                hangup_by: hangupBy
            };
            
            // Validate required fields
            if (!callHistoryData.id || !callHistoryData.agent_id) {
                console.error("Missing required fields - id:", callHistoryData.id, "agent_id:", callHistoryData.agent_id);
                throw new apiError(
                    400,
                    "Missing required fields: id or agent_id",
                    []
                );
            }
            
            console.log("Call history data prepared:", {
                id: callHistoryData.id,
                agent_id: callHistoryData.agent_id,
                agent_name: callHistoryData.agent_name,
                user_number: callHistoryData.user_number,
                status: callHistoryData.status
            });
            
            // Check if call history already exists (to avoid duplicates)
            const existingCall = await CallHistory.findOne({ id: callHistoryData.id });
            
            if (existingCall) {
                console.log("Call history already exists, updating...");
                // Update existing record
                const updatedCall = await CallHistory.findOneAndUpdate(
                    { id: callHistoryData.id },
                    callHistoryData,
                    { new: true, runValidators: true }
                );
                
                console.log("Call history updated successfully:", updatedCall.id);
                
                return res.status(200).json(
                    new apiResponse(200, "Call history updated successfully", updatedCall)
                );
            } else {
                console.log("Creating new call history entry...");
                // Create new record
                const newCallHistory = await CallHistory.create(callHistoryData);
                
                console.log("Call history created successfully:", newCallHistory.id);
                console.log("Call history stored in DB with created_at:", newCallHistory.created_at);
                
                return res.status(201).json(
                    new apiResponse(201, "Call history stored successfully", newCallHistory)
                );
            }
            
        } catch (error) {
            console.error("Error storing call history:", error);
            
            // Handle duplicate key error
            if (error.code === 11000) {
                throw new apiError(
                    409,
                    "Call history with this ID already exists",
                    []
                );
            }
            
            // Handle validation errors
            if (error.name === "ValidationError") {
                throw new apiError(
                    400,
                    "Validation error",
                    Object.values(error.errors).map(err => err.message)
                );
            }
            
            // Re-throw apiError instances
            if (error instanceof apiError) {
                throw error;
            }
            
            // Handle other errors
            throw new apiError(
                500,
                "Failed to store call history",
                [error.message]
            );
        }
    } else {
        // If status is not "completed", just acknowledge the webhook
        console.log("Webhook received with status:", webhookData?.status || "unknown");
        
        return res.status(200).json(
            new apiResponse(200, "Webhook received", { 
                status: webhookData?.status || "unknown",
                message: "Call not completed yet, data not stored"
            })
        );
    }
});

// Get call history
export const getCallHistory = asyncHandler(async (req, res) => {
    try {
        // Get pagination parameters
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;
        
        // Get total count for pagination
        const totalCalls = await CallHistory.countDocuments();
        const totalPages = Math.ceil(totalCalls / limit);
        
        // Get paginated call history
        const callHistory = await CallHistory.find()
            .sort({ created_at: -1 }) // Sort by created_at descending (newest first)
            .select('agent_name conversation_duration user_number agent_number recording_url transcript created_at')
            .skip(skip)
            .limit(limit)
            .lean();
        
        // Format the data for frontend
        const formattedHistory = callHistory.map(call => {
            let callTime = '';
            if (call.created_at) {
                // Convert to Indian Standard Time (IST)
                const date = call.created_at instanceof Date 
                    ? call.created_at 
                    : new Date(call.created_at);
                
                // Use Intl.DateTimeFormat for reliable IST conversion
                const formatter = new Intl.DateTimeFormat('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: true
                });
                
                callTime = formatter.format(date);
            }
            
            return {
                id: call._id,
                agent_name: call.agent_name,
                duration: formatDuration(call.conversation_duration),
                customer_phone: call.user_number,
                agent_number: call.agent_number,
                recording_url: call.recording_url || '',
                transcript: call.transcript,
                call_time: callTime
            };
        });
        
        return res.status(200).json(
            new apiResponse(200, "Call history fetched successfully", {
                data: formattedHistory,
                pagination: {
                    currentPage: page,
                    totalPages: totalPages,
                    totalCalls: totalCalls,
                    limit: limit,
                    hasNextPage: page < totalPages,
                    hasPrevPage: page > 1
                }
            })
        );
    } catch (error) {
        console.error("Error fetching call history:", error);
        throw new apiError(
            500,
            "Failed to fetch call history",
            [error.message]
        );
    }
});

// Get call statistics
export const getCallStatistics = asyncHandler(async (req, res) => {
    try {
        // Get total calls
        const totalCalls = await CallHistory.countDocuments();
        
        // Get today's calls (start of today to now)
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        
        const todayCalls = await CallHistory.countDocuments({
            created_at: { $gte: startOfToday }
        });
        
        // Get total cost (sum of all total_cost)
        const totalCostResult = await CallHistory.aggregate([
            {
                $group: {
                    _id: null,
                    totalCost: { $sum: "$total_cost" }
                }
            }
        ]);
        
        const totalCost = totalCostResult.length > 0 ? totalCostResult[0].totalCost : 0;
        
        const statistics = {
            totalCalls,
            todayCalls,
            totalCost: totalCost.toFixed(2) // Round to 2 decimal places
        };
        
        return res.status(200).json(
            new apiResponse(200, "Statistics fetched successfully", statistics)
        );
    } catch (error) {
        console.error("Error fetching statistics:", error);
        throw new apiError(
            500,
            "Failed to fetch statistics",
            [error.message]
        );
    }
});

// Helper function to format duration
const formatDuration = (seconds) => {
    if (!seconds || seconds === 0) return "0s";
    
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    
    if (minutes > 0) {
        return `${minutes}m ${remainingSeconds}s`;
    }
    return `${remainingSeconds}s`;
};

// Language to Agent ID mapping (reverse of AGENT_MAPPING)
const LANGUAGE_TO_AGENT_ID = {
    "hindi": "4f3343b6-93eb-4e64-9268-bc2f70eb677f",
    "gujarati": "0adb27da-eaff-4e93-ba43-9e01a055b61e",
    "marathi": "140dd6bd-90a3-4e8a-9361-1612314a5a98"
};

export const makeCall = asyncHandler(async (req, res) => {
    try {
        const { language, recipient_phone_number, from_phone_number } = req.body;
        
        console.log("Making call request:", { language, recipient_phone_number, from_phone_number });
        
        // Validate required fields
        if (!language || !recipient_phone_number) {
            throw new apiError(
                400,
                "Missing required fields: language and recipient_phone_number are required",
                []
            );
        }
        
        // Map language to agent_id
        const agent_id = LANGUAGE_TO_AGENT_ID[language.toLowerCase()];
        
        if (!agent_id) {
            throw new apiError(
                400,
                "Invalid language. Supported languages: hindi, gujarati, marathi",
                []
            );
        }
        
        // Prepare request body according to Bolna API
        const requestBody = {
            agent_id: agent_id,
            recipient_phone_number: recipient_phone_number
        };
        
        // Add from_phone_number if provided
        if (from_phone_number) {
            requestBody.from_phone_number = from_phone_number;
        } else if (process.env.BOLNA_FROM_PHONE_NUMBER) {
            requestBody.from_phone_number = process.env.BOLNA_FROM_PHONE_NUMBER;
        }
        
        // Make API call to Bolna
        const bolnaApiUrl = process.env.BOLNA_URI;
        const bolnaApiKey = process.env.BOLNA_API_KEY;
        
        console.log("Bolna API URL:", bolnaApiUrl);
        console.log("Bolna API Key:", bolnaApiKey);

        if(!bolnaApiUrl)
        {
            throw new apiError(
                500,
                "Bolna API URL is not configured",
                []
            );
        }
        
        if (!bolnaApiKey) {
            throw new apiError(
                500,
                "Bolna API key is not configured",
                []
            );
        }
        
        console.log("Calling Bolna API:", bolnaApiUrl);
        console.log("Request body:", requestBody);
        
        const response = await axios.post(bolnaApiUrl, requestBody, {
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${bolnaApiKey}`
            }
        });
        
        console.log("Call made successfully:", response.data);
        
        // Store the phone number in our database so webhook can track it
        try {
            await CalledPhone.findOneAndUpdate(
                { phone_number: recipient_phone_number },
                { phone_number: recipient_phone_number, called_at: new Date() },
                { upsert: true, new: true }
            );
            console.log("Phone number stored for tracking:", recipient_phone_number);
        } catch (error) {
            console.error("Error storing phone number:", error);
            // Don't fail the request if storing phone number fails
        }
        
        return res.status(200).json(
            new apiResponse(200, "Call initiated successfully", response.data)
        );
        
    } catch (error) {
        console.error("Error making call:", error);
        
        // Handle axios errors
        if (error.response) {
            throw new apiError(
                error.response.status || 500,
                error.response.data?.message || "Failed to make call",
                error.response.data?.errors || []
            );
        }
        
        // Re-throw apiError instances
        if (error instanceof apiError) {
            throw error;
        }
        
        // Handle other errors
        throw new apiError(
            500,
            "Failed to make call",
            [error.message]
        );
    }
});