import { Icon } from '@/shared/ui'

/** The organizer's logo, or the trophy (a tree in the Christmas theme) when there is none. */
export function BrandMark({ logo }: { logo: string | null }) {
  return logo ? <img className="brand-mark" src={logo} alt="" /> : <Icon name="trophy" />
}
