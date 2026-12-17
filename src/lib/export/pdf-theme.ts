export const PDF_PAGE = {
  size: "A4" as const,
  width: 595.28,
  height: 841.89,
  marginLeft: 44,
  marginRight: 44,
  marginTop: 48,
  marginBottom: 44,
  get contentWidth() {
    return this.width - this.marginLeft - this.marginRight;
  },
  get contentBottom() {
    return this.height - this.marginBottom;
  },
} as const;

export const PDF_COLORS = {
  brandDark: "#075C32",
  brandPrimary: "#107C41",
  brandMintTint: "#ECFDF5",
  brandMintBorder: "#A7F3D0",
  brandLogoBg: "#0F241B",
  brandLogoDot: "#36E6A0",

  white: "#FFFFFF",
  surfaceSubtle: "#F8FAFC",
  surfaceMuted: "#F1F5F9",
  borderLight: "#E5E7EB",
  borderMedium: "#CBD5E1",

  textHeading: "#0F172A",
  textBody: "#1F2937",
  textMuted: "#4B5563",
  textLight: "#6B7280",

  badgeConfirmedBg: "#DCFCE7",
  badgeConfirmedText: "#166534",
  badgeConfirmedBorder: "#86EFAC",

  badgeUnclearBg: "#FEF3C7",
  badgeUnclearText: "#92400E",
  badgeUnclearBorder: "#FCD34D",

  badgeMissingBg: "#FEE2E2",
  badgeMissingText: "#B91C1C",
  badgeMissingBorder: "#FCA5A5",

  badgeDisputedBg: "#FFE4E6",
  badgeDisputedText: "#9F1239",
  badgeDisputedBorder: "#FDA4AF",

  badgeInfoBg: "#E0F2FE",
  badgeInfoText: "#075985",
  badgeInfoBorder: "#7DD3FC",

  badgeNeutralBg: "#F3F4F6",
  badgeNeutralText: "#374151",
  badgeNeutralBorder: "#D1D5DB",

  warningBg: "#FFFBEB",
  warningBorder: "#F59E0B",
  warningText: "#92400E",
} as const;

export type PdfStatusTone =
  | "confirmed"
  | "unclear"
  | "missing"
  | "disputed"
  | "info"
  | "neutral";

export function getTonePalette(tone: PdfStatusTone): {
  bg: string;
  text: string;
  border: string;
} {
  switch (tone) {
    case "confirmed":
      return {
        bg: PDF_COLORS.badgeConfirmedBg,
        text: PDF_COLORS.badgeConfirmedText,
        border: PDF_COLORS.badgeConfirmedBorder,
      };
    case "unclear":
      return {
        bg: PDF_COLORS.badgeUnclearBg,
        text: PDF_COLORS.badgeUnclearText,
        border: PDF_COLORS.badgeUnclearBorder,
      };
    case "missing":
      return {
        bg: PDF_COLORS.badgeMissingBg,
        text: PDF_COLORS.badgeMissingText,
        border: PDF_COLORS.badgeMissingBorder,
      };
    case "disputed":
      return {
        bg: PDF_COLORS.badgeDisputedBg,
        text: PDF_COLORS.badgeDisputedText,
        border: PDF_COLORS.badgeDisputedBorder,
      };
    case "info":
      return {
        bg: PDF_COLORS.badgeInfoBg,
        text: PDF_COLORS.badgeInfoText,
        border: PDF_COLORS.badgeInfoBorder,
      };
    default:
      return {
        bg: PDF_COLORS.badgeNeutralBg,
        text: PDF_COLORS.badgeNeutralText,
        border: PDF_COLORS.badgeNeutralBorder,
      };
  }
}
