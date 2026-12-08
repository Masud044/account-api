import { Router } from "express";
import { getSalesDashboard } from "./controller.js";

const router = Router();

// GET /api/report/sales-dashboard?from_date=2026-11-01&to_date=2026-11-30&shed_id=1
router.get("/sale-dashboard", getSalesDashboard);

export default router;