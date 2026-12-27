const PENDING_KICK_TTL_MS = 30_000;

const generatingChatIds = new Set<string>();
const pendingKickChatIds = new Map<string, number>();

export function isChatGenerationBusy(chatId: string): boolean {
  if (generatingChatIds.has(chatId)) {
    return true;
  }
  const reservedAt = pendingKickChatIds.get(chatId);
  if (reservedAt === undefined) {
    return false;
  }
  if (Date.now() - reservedAt >= PENDING_KICK_TTL_MS) {
    pendingKickChatIds.delete(chatId);
    return false;
  }
  return true;
}

/** Holds the target until its generation request starts, so a second kick is rejected. */
export function reserveChatKick(chatId: string): void {
  pendingKickChatIds.set(chatId, Date.now());
}

export function clearChatKickReservation(chatId: string): void {
  pendingKickChatIds.delete(chatId);
}

export function beginChatGeneration(chatId: string): void {
  pendingKickChatIds.delete(chatId);
  generatingChatIds.add(chatId);
}

export function endChatGeneration(chatId: string): void {
  generatingChatIds.delete(chatId);
  pendingKickChatIds.delete(chatId);
}
