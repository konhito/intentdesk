import { Instrument_Sans, Instrument_Serif, JetBrains_Mono } from 'next/font/google'

export const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--serif' })
export const sans = Instrument_Sans({ subsets: ['latin'], variable: '--sans' })
export const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--mono' })
export const fontVars = `${serif.variable} ${sans.variable} ${mono.variable}`
