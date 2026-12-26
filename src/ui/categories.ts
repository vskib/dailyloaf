import { createContext, useContext } from "react";
import {
  isBuiltIn,
  type BuiltInCategory,
  type Category,
  type CategoryIcon,
  type CustomCategory,
} from "../core/types";
import {
  BeautyIcon,
  BusIcon,
  CoffeeIcon,
  FoodIcon,
  GameIcon,
  GiftIcon,
  GymIcon,
  HealthIcon,
  HomeIcon,
  LaundryIcon,
  MovieIcon,
  MusicIcon,
  OtherIcon,
  PersonIcon,
  PetIcon,
  PhoneIcon,
  RepairIcon,
  SchoolIcon,
  ShirtIcon,
  ShoppingIcon,
  TagIcon,
  TravelIcon,
  type Icon,
} from "./icons";

const BUILT_IN: Record<BuiltInCategory, Icon> = {
  Food: FoodIcon,
  Transport: BusIcon,
  School: SchoolIcon,
  "Load/Data": PhoneIcon,
  Boarding: HomeIcon,
  Personal: PersonIcon,
  Other: OtherIcon,
};

/** The pictures to choose from for a category of your own, with their names for screen readers. */
export const PICTURES: Record<CategoryIcon, { label: string; icon: Icon }> = {
  tag: { label: "Tag", icon: TagIcon },
  laundry: { label: "Washing machine", icon: LaundryIcon },
  shirt: { label: "Shirt", icon: ShirtIcon },
  gift: { label: "Gift", icon: GiftIcon },
  game: { label: "Game controller", icon: GameIcon },
  movie: { label: "Movie", icon: MovieIcon },
  music: { label: "Music", icon: MusicIcon },
  coffee: { label: "Cup", icon: CoffeeIcon },
  shopping: { label: "Shopping bag", icon: ShoppingIcon },
  gym: { label: "Dumbbell", icon: GymIcon },
  health: { label: "Heart", icon: HealthIcon },
  beauty: { label: "Scissors", icon: BeautyIcon },
  pet: { label: "Dog", icon: PetIcon },
  travel: { label: "Plane", icon: TravelIcon },
  repair: { label: "Wrench", icon: RepairIcon },
};

/** The user's own categories, for the many places that show an icon. */
export const CategoriesContext = createContext<
  readonly CustomCategory[] | undefined
>(undefined);

export function useCategoryIcon(): (category: Category) => Icon {
  const own = useContext(CategoriesContext);
  return (category) => {
    if (isBuiltIn(category)) return BUILT_IN[category];
    const found = own?.find((c) => c.name === category);
    return found ? PICTURES[found.icon].icon : OtherIcon;
  };
}
