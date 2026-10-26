import {
  Boxes,
  Calculator,
  LayoutDashboard,
  Megaphone,
  WalletCards,
} from "lucide-react"
import { Role } from "../../context/AppContext"

export interface NavItem {
  id: string
  label: string
  roles: Role[]
}

export const NAV_ITEMS: NavItem[] = [
  { id: "Overview", label: "Overview", roles: ["admin"] },
  { id: "Finance", label: "Finance", roles: ["admin", "finance_staff"] },
  { id: "Inventory", label: "Inventory", roles: ["admin", "inventory_staff"] },
  { id: "Marketing", label: "Marketing", roles: ["admin", "marketing_staff"] },
  {
    id: "Accounting",
    label: "Accounting",
    roles: ["admin", "accounting_staff"],
  },
]

export function NavIcon({ id }: { id: string }) {
  const iconProps = {
    "aria-hidden": true,
    className: "h-[18px] w-[18px]",
    strokeWidth: 1.8,
  }

  switch (id) {
    case "Overview":
      return <LayoutDashboard {...iconProps} />
    case "Finance":
      return <WalletCards {...iconProps} />
    case "Inventory":
      return <Boxes {...iconProps} />
    case "Marketing":
      return <Megaphone {...iconProps} />
    case "Accounting":
      return <Calculator {...iconProps} />
    default:
      return <span className="text-xs font-bold">{id[0]}</span>
  }
}
