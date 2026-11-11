import type { StockItem, StockLog } from "../context/AppContext"
import { apiRequest } from "./authApi"

export interface InventoryData {
  items: StockItem[]
  logs: StockLog[]
}

export type StockItemInput = Omit<StockItem, "id">

export async function fetchInventory(): Promise<InventoryData> {
  return apiRequest<InventoryData>("inventory.php")
}

export async function createInventoryItem(
  item: StockItemInput,
): Promise<StockItem> {
  const response = await apiRequest<{ item: StockItem }>(
    "inventory.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item),
    },
    true,
  )
  return response.item
}

export async function updateInventoryItem(
  id: string,
  item: StockItemInput,
): Promise<StockItem> {
  const response = await apiRequest<{ item: StockItem }>(
    "inventory.php",
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...item, id }),
    },
    true,
  )
  return response.item
}

export async function deleteInventoryItem(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    "inventory.php",
    {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    },
    true,
  )
}

export interface StockMovementInput {
  itemId: string
  direction: "in" | "out"
  qty: number
  note: string
}

export async function createStockMovement(
  movement: StockMovementInput,
): Promise<{ log: StockLog; quantity: number }> {
  return apiRequest<{ log: StockLog; quantity: number }>(
    "stock-movement.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(movement),
    },
    true,
  )
}

export async function saveBudgetPurchase(
  requestId: string,
  purchasedDate: string | null,
): Promise<void> {
  await apiRequest<{ requestId: string; purchasedDate: string | null }>(
    "budget-purchase.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, purchasedDate }),
    },
    true,
  )
}
