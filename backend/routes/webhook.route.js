import express from "express";
import { webhook, getCallHistory, makeCall, getCallStatistics } from "../controllers/webhook.controller.js";

const router = express.Router();

router.post("/webhook", webhook);
router.get("/call-history", getCallHistory);
router.get("/statistics", getCallStatistics);
router.post("/make-call", makeCall);

export { router as webhookRouter };