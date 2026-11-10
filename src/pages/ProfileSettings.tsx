import { ChangeEvent, useEffect, useRef, useState } from "react"
import { ImagePlus, Trash2 } from "lucide-react"
import {
  NotificationPreferences,
  useAuthenticatedApp,
} from "../context/AppContext"
import GlassCard from "../components/ui/GlassCard"
import Button from "../components/ui/Button"
import Input from "../components/ui/Input"
import Badge from "../components/ui/Badge"
import InlineMessage from "../components/ui/InlineMessage"
import Avatar from "../components/ui/Avatar"
import { saveProfile } from "../lib/profileApi"

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrator",
  finance_staff: "Finance Staff",
  inventory_staff: "Inventory Staff",
  marketing_staff: "Marketing Staff",
  accounting_staff: "Accounting Staff",
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const AVATAR_SIZE = 256

/* Center-crops and compresses an image to a small square JPEG for profile storage. */
function toAvatarDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const side = Math.min(image.naturalWidth, image.naturalHeight)
      const canvas = document.createElement("canvas")
      canvas.width = AVATAR_SIZE
      canvas.height = AVATAR_SIZE
      const context = canvas.getContext("2d")
      if (!context) {
        URL.revokeObjectURL(url)
        reject(new Error("Canvas unavailable"))
        return
      }
      context.drawImage(
        image,
        (image.naturalWidth - side) / 2,
        (image.naturalHeight - side) / 2,
        side,
        side,
        0,
        0,
        AVATAR_SIZE,
        AVATAR_SIZE,
      )
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL("image/jpeg", 0.85))
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("Unreadable image"))
    }
    image.src = url
  })
}

function getInitials(value: string) {
  return value
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

export default function ProfileSettings() {
  const {
    currentUser,
    setCurrentUser,
    notificationPreferences,
    notificationPreferencesLoading,
    notificationPreferencesError,
    setNotificationPreferences,
  } = useAuthenticatedApp()
  const [name, setName] = useState(currentUser.name)
  const [email, setEmail] = useState(currentUser.email)
  const [avatarUrl, setAvatarUrl] = useState(currentUser.avatarUrl)
  const [photoError, setPhotoError] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState("")
  const [preferenceSaving, setPreferenceSaving] = useState(false)
  const [preferenceSaveError, setPreferenceSaveError] = useState("")
  const [errors, setErrors] = useState({ name: "", email: "" })

  useEffect(() => {
    setName(currentUser.name)
    setEmail(currentUser.email)
    setAvatarUrl(currentUser.avatarUrl)
    setPhotoError("")
    setErrors({ name: "", email: "" })
  }, [
    currentUser.id,
    currentUser.name,
    currentUser.email,
    currentUser.avatarUrl,
  ])

  async function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/")) {
      setPhotoError("Choose an image file (JPG, PNG, or WebP).")
      return
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setPhotoError("Choose an image smaller than 5 MB.")
      return
    }
    try {
      setAvatarUrl(await toAvatarDataUrl(file))
      setPhotoError("")
    } catch {
      setPhotoError("That image could not be read. Try another file.")
    }
  }

  async function save() {
    const nextErrors = {
      name: name.trim() ? "" : "Display name is required.",
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ? ""
        : "Enter a valid email address.",
    }
    setErrors(nextErrors)
    if (nextErrors.name || nextErrors.email) return
    setSaving(true)
    setSaveError("")
    try {
      const updatedUser = await saveProfile({
        name: name.trim(),
        email: email.trim(),
        avatarUrl,
      })
      setCurrentUser(updatedUser)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Unable to save profile",
      )
    } finally {
      setSaving(false)
    }
  }

  async function togglePreference(key: keyof NotificationPreferences) {
    setPreferenceSaving(true)
    setPreferenceSaveError("")
    try {
      await setNotificationPreferences({
        ...notificationPreferences,
        [key]: !notificationPreferences[key],
      })
    } catch (error) {
      setPreferenceSaveError(
        error instanceof Error
          ? error.message
          : "Unable to save notification preference",
      )
    } finally {
      setPreferenceSaving(false)
    }
  }

  return (
    <div className="page-stack mx-auto w-full max-w-2xl">
      {/* Profile Info */}
      <GlassCard className="section-rise section-1">
        <h2 className="mb-4 text-base font-semibold text-(--text) leading-5.5">
          Profile Information
        </h2>

        <div className="mb-4 flex flex-wrap items-center gap-4">
          <Avatar
            initials={getInitials(name) || "?"}
            avatarColor={currentUser.avatarColor}
            avatarUrl={avatarUrl}
            className="h-16 w-16 rounded-xl text-xl"
          />
          <div className="min-w-0">
            <p className="mb-2 text-sm font-medium text-(--text)">
              Profile Photo
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus aria-hidden="true" className="h-3.5 w-3.5" />
                {avatarUrl ? "Change photo" : "Upload photo"}
              </Button>
              {avatarUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setAvatarUrl(undefined)
                    setPhotoError("")
                  }}
                >
                  <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                  Remove
                </Button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              tabIndex={-1}
              aria-label="Upload profile photo"
              onChange={choosePhoto}
            />
            <p className="mt-2 text-xs text-(--text-muted)">
              JPG, PNG, or WebP up to 5 MB. Cropped to a square.
            </p>
            {photoError && (
              <p role="alert" className="mt-1 text-xs text-(--danger)">
                {photoError}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <Input
            label="Display Name"
            required
            error={errors.name}
            value={name}
            disabled={saving}
            onChange={(e) => {
              setName(e.target.value)
              setErrors((value) => ({ ...value, name: "" }))
            }}
          />
          <Input
            label="Email Address"
            required
            error={errors.email}
            type="email"
            value={email}
            disabled={saving}
            onChange={(e) => {
              setEmail(e.target.value)
              setErrors((value) => ({ ...value, email: "" }))
            }}
          />
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-semibold text-(--text-secondary) tracking-wide uppercase">
              Username
            </label>
            <div className="flex items-center gap-2 rounded-lg border border-(--border) bg-(--surface-raised) px-3 py-2.5">
              <span className="text-sm text-(--text-secondary)">
                {currentUser.username}
              </span>
              <Badge variant="neutral" size="sm" dot={false}>
                Read-only
              </Badge>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-semibold text-(--text-secondary) tracking-wide uppercase">
              Role
            </label>
            <div className="flex items-center gap-2 rounded-lg border border-(--border) bg-(--surface-raised) px-3 py-2.5">
              <span className="text-sm text-(--text-secondary)">
                {ROLE_LABELS[currentUser.role]}
              </span>
              <Badge variant="neutral" size="sm" dot={false}>
                Read-only
              </Badge>
            </div>
          </div>
          {currentUser.department && (
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-(--text-secondary) tracking-wide uppercase">
                Department
              </label>
              <div className="rounded-lg border border-(--border) bg-(--surface-raised) px-3 py-2.5 text-sm text-(--text-secondary)">
                {currentUser.department}
              </div>
            </div>
          )}
        </div>

        {saveError && <InlineMessage tone="danger">{saveError}</InlineMessage>}

        <div
          className="mt-5 flex items-center gap-3 pt-5"
          style={{ borderTop: "1px solid var(--border)" }}
        >
          <Button onClick={save} disabled={saving} className="min-w-28">
            {saving ? "Saving..." : saved ? "Saved!" : "Save Changes"}
          </Button>
          {saved && (
            <span
              role="status"
              className="text-xs font-semibold text-(--success)"
            >
              Profile updated successfully
            </span>
          )}
        </div>
      </GlassCard>

      {/* Notification Preferences */}
      <GlassCard className="section-rise section-2">
        <h2 className="mb-4 text-base font-semibold text-(--text) leading-5.5">
          Notification Preferences
        </h2>
        {notificationPreferencesLoading && (
          <p role="status" className="mb-3 text-xs text-(--text-secondary)">
            Loading preferences...
          </p>
        )}
        {(notificationPreferencesError || preferenceSaveError) && (
          <InlineMessage tone="danger">
            {preferenceSaveError || notificationPreferencesError}
          </InlineMessage>
        )}
        <div className="flex flex-col gap-1">
          {[
            {
              key: "budget",
              label: "Budget Requests",
              sub: "Notify when budget requests are submitted or approved",
            },
            {
              key: "stock",
              label: "Stock Alerts",
              sub: "Low-stock alerts from Inventory",
            },
            {
              key: "lead",
              label: "Lead Activity",
              sub: "New leads and conversions from Marketing",
            },
            {
              key: "system",
              label: "System Messages",
              sub: "Reports ready and general system notifications",
            },
          ].map((item) => (
            <div
              key={item.key}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 py-3 last:border-0"
              style={{ borderBottom: "1px solid var(--border)" }}
            >
              <div className="min-w-0">
                <p className="clamp-title text-sm font-medium text-(--text)">
                  {item.label}
                </p>
                <p className="clamp-2 mt-0.5 text-xs text-(--text-secondary)">
                  {item.sub}
                </p>
              </div>
              <button
                onClick={() =>
                  void togglePreference(
                    item.key as keyof NotificationPreferences,
                  )
                }
                disabled={
                  notificationPreferencesLoading ||
                  preferenceSaving ||
                  Boolean(notificationPreferencesError)
                }
                className="relative mt-0.5 h-7 w-12 shrink-0 overflow-hidden rounded-full border p-0 transition-[background-color,border-color,box-shadow,transform] duration-200 ease-out hover:shadow-[0_0_0_3px_color-mix(in_srgb,var(--primary)_12%,transparent)] active:scale-95"
                style={{
                  background: notificationPreferences[
                    (item.key as keyof typeof notificationPreferences)
                  ]
                    ? "var(--primary)"
                    : "var(--surface-raised)",
                  borderColor: notificationPreferences[
                    (item.key as keyof typeof notificationPreferences)
                  ]
                    ? "var(--primary)"
                    : "var(--border-strong)",
                }}
                role="switch"
                aria-checked={
                  notificationPreferences[
                    (item.key as keyof typeof notificationPreferences)
                  ]
                }
                aria-label={item.label}
                title={`${item.label}: ${
                  notificationPreferences[
                    (item.key as keyof typeof notificationPreferences)
                  ]
                    ? "On"
                    : "Off"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1 top-1/2 h-5 w-5 rounded-full bg-(--surface) shadow-[0_1px_3px_rgba(0,0,0,0.3)] transition-transform duration-200 ease-out"
                  style={{
                    transform: notificationPreferences[
                      (item.key as keyof typeof notificationPreferences)
                    ]
                      ? "translate(20px, -50%)"
                      : "translate(0, -50%)",
                  }}
                />
              </button>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Security */}
      <GlassCard className="section-rise section-4">
        <h2 className="mb-4 text-base font-semibold text-(--text) leading-5.5">
          Security
        </h2>
        <div className="flex flex-col gap-1">
          <div
            className="flex items-center justify-between py-3"
            style={{ borderBottom: "1px solid var(--border)" }}
          >
            <div>
              <p className="text-sm font-medium text-(--text)">
                Password
              </p>
              <p className="mt-0.5 text-xs text-(--text-secondary)">
                Last changed 30 days ago
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled
              title="Requires backend authentication"
            >
              Change Password
            </Button>
          </div>
          <div className="flex items-center justify-between py-3">
            <div>
              <p className="text-sm font-medium text-(--text)">
                Two-Factor Authentication
              </p>
              <p className="mt-0.5 text-xs text-(--text-secondary)">
                Add an extra layer of security
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled
              title="Requires backend authentication"
            >
              Enable 2FA
            </Button>
          </div>
        </div>
        <div className="mt-4">
          <InlineMessage>
            Security controls require backend authentication and are unavailable
            in this prototype.
          </InlineMessage>
        </div>
      </GlassCard>
    </div>
  )
}