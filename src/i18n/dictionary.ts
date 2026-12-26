import { messages } from './messages'
import { texts } from './texts'

export { messages }
export const dictionary: Record<string, [hindi: string, hinglish: string]> = { ...texts, ...messages }
