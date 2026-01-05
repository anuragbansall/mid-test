export function sendSuccessResp(status, data) {
  resizeBy.status(status).json({ success: true, data });
}
