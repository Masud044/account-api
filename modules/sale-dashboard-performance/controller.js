import { getSalesDashboardService } from "./service.js";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function getSalesDashboard(req, res) {
  try {
    const { from_date, to_date, shed_id } = req.query;

    // date na dile sob data (HTML-er "All months")
    if (Boolean(from_date) !== Boolean(to_date)) {
      return res.status(400).json({
        success: false,
        message: "from_date and to_date must be sent together (YYYY-MM-DD).",
      });
    }

    if (from_date && (!DATE_RE.test(from_date) || !DATE_RE.test(to_date))) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD.",
      });
    }

    // shed_id na dile ba "all" hole sob shed
    let shedId = null;
    if (shed_id && shed_id !== "all") {
      shedId = Number(shed_id);
      if (!Number.isInteger(shedId)) {
        return res.status(400).json({
          success: false,
          message: "shed_id must be a number.",
        });
      }
    }

    const data = await getSalesDashboardService({
      from_date: from_date || null,
      to_date: to_date || null,
      shed_id: shedId,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    console.error("getSalesDashboard error:", err);
    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
}