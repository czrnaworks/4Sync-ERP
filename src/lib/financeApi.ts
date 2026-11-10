import type { BudgetRequest, Transaction } from "../context/AppContext"
import { apiRequest } from "./authApi"

export interface FinanceData {
  transactions: Transaction[]
  budgetRequests: BudgetRequest[]
}

export async function fetchFinance(): Promise<FinanceData> {
  return apiRequest<FinanceData>("finance.php")
}

export async function createTransaction(
  transaction: Omit<Transaction, "id" | "department" | "status">,
): Promise<Transaction> {
  const response = await apiRequest<{ transaction: Transaction }>(
    "transactions.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(transaction),
    },
    true,
  )
  return response.transaction
}

export async function decideBudgetRequest(
  requestId: string,
  decision: "approved" | "rejected",
): Promise<{ budgetRequest: BudgetRequest; transaction: Transaction | null }> {
  return apiRequest<{ budgetRequest: BudgetRequest; transaction: Transaction | null }>(
    "budget-decision.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, decision }),
    },
    true,
  )
}
