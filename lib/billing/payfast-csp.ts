export function payFastFormActionForEnv(vercelEnv?: string, branch?: string, mode?: string) {
  if (vercelEnv === "production" && mode === "live") return " https://www.payfast.co.za";
  if (vercelEnv === "preview" && branch === "staging" && mode !== "live") {
    return " https://sandbox.payfast.co.za";
  }
  return "";
}
