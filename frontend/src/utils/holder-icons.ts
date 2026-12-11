import CrabIcon from '@/assets/icons/crab.svg?component'
import DolphinIcon from '@/assets/icons/dolphin.svg?component'
import FishIcon from '@/assets/icons/fish.svg?component'
import OctopusIcon from '@/assets/icons/octopus.svg?component'
import SharkIcon from '@/assets/icons/shark.svg?component'
import ShrimpIcon from '@/assets/icons/shrimp.svg?component'
import SquidIcon from '@/assets/icons/squid.svg?component'
import StingrayIcon from '@/assets/icons/stingray.svg?component'
import WhaleIcon from '@/assets/icons/whale.svg?component'

const holderIcons = [
  ShrimpIcon,
  CrabIcon,
  FishIcon,
  SquidIcon,
  OctopusIcon,
  StingrayIcon,
  DolphinIcon,
  SharkIcon,
  WhaleIcon,
]

export const getHolderIcon = (balance?: string | null) => {
  if (balance != null) {
    const ada = BigInt(balance) / 1_000_000n
    return holderIcons[ada > 0n ? Math.min(ada.toString().length, holderIcons.length - 1) : 0]
  }
}
