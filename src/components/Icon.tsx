import {
  ArrowLeft, ArrowRight, ArrowSquareOut, CaretRight, ChatCircleDots, ChatText, CloudArrowUp, CloudSlash, Envelope,
  Eye, EyeSlash, Sparkle as Fallback, Gear, Gift, HandHeart, Heart, House, ImageSquare, List, MagnifyingGlass, NotePencil, Package,
  Palette, PaintBrush, PencilSimple, Plus, PlusSquare, Shapes, ShoppingBag, Sparkle, SquaresFour, Star, Storefront,
  Trash, WarningCircle, X, type Icon as PhosphorIcon,
} from '@phosphor-icons/react';

const ICONS: Record<string, PhosphorIcon> = {
  add: Plus, add_box: PlusSquare, add_photo_alternate: ImageSquare, arrow_back: ArrowLeft, arrow_forward: ArrowRight,
  auto_awesome: Sparkle, brush: PaintBrush, category: Shapes, chat: ChatCircleDots, chevron_right: CaretRight,
  close: X, cloud_off: CloudSlash, cloud_upload: CloudArrowUp, dashboard: SquaresFour, delete: Trash,
  delete_forever: Trash, edit: PencilSimple, edit_square: NotePencil, error: WarningCircle, favorite: Heart,
  grid_view: SquaresFour, home: House, inventory_2: Package, mail: Envelope, menu: List, open_in_new: ArrowSquareOut,
  palette: Palette, rate_review: ChatText, redeem: Gift, reviews: ChatText, search: MagnifyingGlass,
  settings: Gear, shopping_bag: ShoppingBag, star: Star, storefront: Storefront, visibility: Eye,
  visibility_off: EyeSlash, volunteer_activism: HandHeart,
};

interface IconProps {
  name: string;
  className?: string;
  filled?: boolean;
}

export function Icon({ name, className = '', filled = false }: IconProps) {
  const Glyph = ICONS[name] ?? Fallback;
  return (
    <Glyph
      size="1em"
      weight={filled ? 'fill' : 'duotone'}
      className={`inline-block shrink-0 align-middle ${className}`}
      aria-hidden="true"
    />
  );
}
