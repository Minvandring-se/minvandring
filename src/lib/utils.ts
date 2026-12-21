import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Bredd och sidmarginal för menyn på de utloggade sidorna: närmare skärmens kanter på stora skärmar, men högst 1440 px bred. */
export const menyBredd = 'mx-auto w-full max-w-[90rem] px-[clamp(1.5rem,4vw,4rem)]'

/**
 * Största bredd för en lista med namn till vänster och vikt eller knappar till höger (packning, Vem tar med vad,
 * inköpslistan, skafferiet), så att det som hör ihop inte hamnar 1000 px isär på en bred skärm.
 */
export const listbredd = 'max-w-3xl'
