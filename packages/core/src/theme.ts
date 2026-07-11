import { EmbedBuilder, ColorResolvable } from "discord.js";

export const VAC_COLORS = {
  primary: 0x7c3aed, // #7C3AED
  secondary: 0x00bfff, // #00BFFF
} as const;

export const VAC_FOOTER = "© VAC Safe Community";

export interface ThemeOverrides {
  colorPrimary?: string | null;
  colorSecondary?: string | null;
  footerText?: string | null;
}

/**
 * Builds a themed embed. Pass a guild's theme overrides (from the Guild
 * table) to let each server customize colors/footer while still falling
 * back to the VAC Safe brand defaults.
 */
export function vacEmbed(overrides?: ThemeOverrides) {
  const color = (overrides?.colorPrimary ?? VAC_COLORS.primary) as ColorResolvable;
  const footer = overrides?.footerText ?? VAC_FOOTER;

  return new EmbedBuilder().setColor(color).setFooter({ text: footer });
}

export function vacSecondaryEmbed(overrides?: ThemeOverrides) {
  const color = (overrides?.colorSecondary ?? VAC_COLORS.secondary) as ColorResolvable;
  const footer = overrides?.footerText ?? VAC_FOOTER;

  return new EmbedBuilder().setColor(color).setFooter({ text: footer });
}
