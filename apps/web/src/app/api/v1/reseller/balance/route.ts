import { apiJson, withApiCaller } from "@/server/reseller/api-http";
import { getWalletBalance } from "@/server/wallet/ledger";

/** GET /api/v1/reseller/balance — saldo dompet reseller (Rupiah, string). */
export async function GET(req: Request) {
  const auth = await withApiCaller(req);
  if ("response" in auth) return auth.response;
  const balance = await getWalletBalance(auth.caller.userId);
  return apiJson({ success: true, data: { balance: balance.toString(), currency: "IDR" } });
}
