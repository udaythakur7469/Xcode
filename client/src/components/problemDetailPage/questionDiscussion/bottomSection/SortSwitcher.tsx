"use client";

import React from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import {
  Check,
  ChevronDown,
  Clock,
  Eye,
  Heart,
  HeartOff,
  History,
  LucideIcon,
  MessagesSquare,
  Target,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DEFAULT_POST_SORT, PostSort } from "@/features/postStore";

type SortOption = {
  value: PostSort;
  label: string;
  description?: string;
  icon: LucideIcon;
  group: string;
};

const SORT_OPTIONS: SortOption[] = [
  {
    value: "relevance",
    label: "Relevance",
    description: "Best match first",
    icon: Target,
    group: "Best match",
  },
  {
    value: "newest",
    label: "Newest",
    description: "Latest posts first",
    icon: Clock,
    group: "Date",
  },
  {
    value: "oldest",
    label: "Oldest",
    description: "Earliest posts first",
    icon: History,
    group: "Date",
  },
  { value: "liked", label: "Most liked", icon: Heart, group: "Popularity" },
  {
    value: "disliked",
    label: "Most disliked",
    icon: HeartOff,
    group: "Popularity",
  },
  {
    value: "commented",
    label: "Most commented",
    icon: MessagesSquare,
    group: "Popularity",
  },
  { value: "viewed", label: "Most viewed", icon: Eye, group: "Popularity" },
];

type SortSwitcherProps = {
  value: PostSort;
  onChange: (sort: PostSort) => void;
};

const SortSwitcher: React.FC<SortSwitcherProps> = ({ value, onChange }) => {
  const current =
    SORT_OPTIONS.find((option) => option.value === value) ?? SORT_OPTIONS[0];
  const CurrentIcon = current.icon;
  // Anything other than the default order is highlighted, so it is obvious the
  // list is not in its normal order
  const isCustomSort = value !== DEFAULT_POST_SORT;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Sort posts, currently ${current.label}`}
          className={`group inline-flex h-[30px] items-center gap-[7px] rounded-[9px] border pl-2.5 pr-2 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-glow ${
            isCustomSort
              ? "border-transparent bg-brand-muted text-brand"
              : "border-black/10 bg-secondary text-foreground hover:border-black/20 dark:border-white/10 dark:hover:border-white/20"
          }`}
        >
          <CurrentIcon className="h-3.5 w-3.5" />
          <span>
            <span
              className={isCustomSort ? "opacity-75" : "text-muted-foreground"}
            >
              Sort:
            </span>{" "}
            {current.label}
          </span>
          <ChevronDown className="h-3.5 w-3.5 opacity-70 transition-transform group-data-[state=open]:rotate-180" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-[244px] rounded-xl border-black/10 p-1.5 dark:border-white/10"
      >
        <DropdownMenuPrimitive.RadioGroup
          value={value}
          onValueChange={(next) => onChange(next as PostSort)}
        >
          {SORT_OPTIONS.map((option, index) => {
            const Icon = option.icon;
            const startsGroup =
              index === 0 || SORT_OPTIONS[index - 1].group !== option.group;

            return (
              <React.Fragment key={option.value}>
                {startsGroup && (
                  <>
                    {index > 0 && <DropdownMenuSeparator />}
                    <DropdownMenuLabel className="px-2.5 pb-1 pt-2 text-[11.5px] font-semibold text-muted-foreground">
                      {option.group}
                    </DropdownMenuLabel>
                  </>
                )}
                <DropdownMenuPrimitive.RadioItem
                  value={option.value}
                  className="group/item flex w-full cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] outline-none transition-colors focus:bg-secondary data-[state=checked]:font-semibold data-[state=checked]:text-brand"
                >
                  <Icon className="h-4 w-4 text-muted-foreground group-data-[state=checked]/item:text-brand" />
                  <span className="flex-1 leading-tight">
                    {option.label}
                    {option.description && (
                      <span className="block text-[11.5px] font-normal text-muted-foreground">
                        {option.description}
                      </span>
                    )}
                  </span>
                  <DropdownMenuPrimitive.ItemIndicator>
                    <Check
                      className="h-[15px] w-[15px] text-brand"
                      strokeWidth={2.6}
                    />
                  </DropdownMenuPrimitive.ItemIndicator>
                </DropdownMenuPrimitive.RadioItem>
              </React.Fragment>
            );
          })}
        </DropdownMenuPrimitive.RadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default SortSwitcher;
