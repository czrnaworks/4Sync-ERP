import type { BudgetRequest, Campaign, Lead, Transaction } from "../context/AppContext"
import { apiRequest } from "./authApi"

export interface MarketingData {
  campaigns: Campaign[]
  leads: Lead[]
}

export async function fetchMarketing(): Promise<MarketingData> {
  return apiRequest<MarketingData>("marketing.php")
}

export async function createCampaign(
  campaign: Omit<Campaign, "id">,
): Promise<Campaign> {
  const response = await apiRequest<{ campaign: Campaign }>(
    "campaigns.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(campaign),
    },
    true,
  )
  return response.campaign
}

export async function updateCampaignRecord(
  id: string,
  campaign: Omit<Campaign, "id">,
): Promise<Campaign> {
  const response = await apiRequest<{ campaign: Campaign }>(
    "campaigns.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...campaign, id }),
    },
    true,
  )
  return response.campaign
}

export async function createLead(
  lead: Omit<Lead, "id" | "dealValue" | "convertedDate">,
): Promise<Lead> {
  const response = await apiRequest<{ lead: Lead }>(
    "leads.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create", ...lead }),
    },
    true,
  )
  return response.lead
}

export async function markLeadContacted(id: string): Promise<Lead> {
  const response = await apiRequest<{ lead: Lead }>(
    "leads.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "contacted", id }),
    },
    true,
  )
  return response.lead
}

export async function convertLead(
  id: string,
  dealValue: number,
): Promise<{ lead: Lead; transaction: Transaction }> {
  return apiRequest<{ lead: Lead; transaction: Transaction }>(
    "leads.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "convert", id, dealValue }),
    },
    true,
  )
}

export async function createBudgetRequest(
  request: Omit<BudgetRequest, "id" | "linkedTransactionId"> & {
    campaignId?: string
    itemId?: string
  },
): Promise<BudgetRequest> {
  const response = await apiRequest<{ budgetRequest: BudgetRequest }>(
    "budget-requests.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    },
    true,
  )
  return response.budgetRequest
}
