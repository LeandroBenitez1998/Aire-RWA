"use client";

import Link from "next/link";
import Image from "next/image";
import { buttonVariants } from "@/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { MobileNav } from "@/components/ui/navbar";
import { LanguageSelectorDropdown } from "@/components/ui/language-selector-dropdown";
import { LANDING_COPY, type NavItem } from "@/lib/landing-i18n";
import { setLocale, useLocale, type Locale } from "@/lib/locale";
import { cn } from "@/lib/utils";

// Sits on top of the cloud hero, so it uses light text.
export function SiteHeader({
  locale,
  onLocaleChange,
}: {
  locale?: Locale;
  onLocaleChange?: (locale: Locale) => void;
} = {}) {
  const storeLocale = useLocale();
  const activeLocale = locale ?? storeLocale;
  const handleLocaleChange = onLocaleChange ?? setLocale;
  const h = LANDING_COPY[activeLocale].header;
  const mobileNav = [
    {
      name: h.mobileMenuGroup,
      items: [
        { href: "/#como-funciona", label: h.howItWorks },
        { href: "/validacion", label: h.whyExistsMobile },
        { href: "/rwa", label: h.rwa },
        { href: "/demo-videos", label: h.demoVideos },
        { href: "/#faq", label: h.faq },
      ],
    },
    {
      name: h.residentsGroup,
      items: h.residents.map(({ href, title }) => ({ href, label: title })),
    },
    {
      name: h.transparencyGroup,
      items: h.transparency.map(({ href, title }) => ({ href, label: title })),
    },
  ];
  const desktopGroups = [
    { id: "residentes", name: h.residentsGroup, items: h.residents },
    { id: "transparencia", name: h.transparencyGroup, items: h.transparency },
  ];

  return (
    <header className="absolute inset-x-0 top-0 z-20 text-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
        <div className="flex items-center gap-2">
          <MobileNav nav={mobileNav} className="text-white" />
          <Link
            href="/"
            className="flex items-center gap-2 text-lg font-semibold tracking-tight"
          >
            <Image src="/aire-mark.png" alt="" width={24} height={24} priority />
            Aire
          </Link>
        </div>

        <NavigationMenu className="max-md:hidden">
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuTrigger className="h-8 bg-transparent px-3 text-white hover:bg-white/15 hover:text-white focus:bg-white/15 focus:text-white data-open:bg-white/15 data-open:hover:bg-white/20 data-open:focus:bg-white/15 data-popup-open:bg-white/15 data-popup-open:hover:bg-white/20">
                {h.productTrigger}
              </NavigationMenuTrigger>
              <NavigationMenuContent className="grid w-[500px] grid-cols-2 gap-4 p-3">
                {desktopGroups.map((group) => (
                  <div key={group.id}>
                    <h3 className="mb-2 px-2 text-sm font-light text-foreground/70">
                      {group.name}
                    </h3>
                    <ul className="grid gap-1">
                      {group.items.map((item) => (
                        <ListItem key={item.title} {...item} />
                      ))}
                    </ul>
                  </div>
                ))}
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuLink
                render={<Link href="/#como-funciona" />}
                className="px-3 py-1.5 font-medium text-white hover:bg-white/15 focus:bg-white/15"
              >
                {h.howItWorks}
              </NavigationMenuLink>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuLink
                render={<Link href="/validacion" />}
                className="px-3 py-1.5 font-medium text-white hover:bg-white/15 focus:bg-white/15"
              >
                {h.whyExists}
              </NavigationMenuLink>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuLink
                render={<Link href="/rwa" />}
                className="px-3 py-1.5 font-medium text-white hover:bg-white/15 focus:bg-white/15"
              >
                {h.rwa}
              </NavigationMenuLink>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuLink
                render={<Link href="/demo-videos" />}
                className="px-3 py-1.5 font-medium text-white hover:bg-white/15 focus:bg-white/15"
              >
                {h.demoVideos}
              </NavigationMenuLink>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuLink
                render={<Link href="/#faq" />}
                className="px-3 py-1.5 font-medium text-white hover:bg-white/15 focus:bg-white/15"
              >
                {h.faq}
              </NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>

        <div className="flex flex-1 items-center justify-end gap-2">
          <LanguageSelectorDropdown
            value={activeLocale}
            onChange={handleLocaleChange}
            variant="glass"
            align="right"
          />
          <Link
            href="/demo"
            className={cn(
              buttonVariants({ size: "sm" }),
              "bg-white text-[#0b2547] hover:bg-white/90",
            )}
          >
            {h.cta}
          </Link>
        </div>
      </div>
    </header>
  );
}

function ListItem({ title, description, href }: NavItem) {
  return (
    <li>
      <NavigationMenuLink
        render={<Link href={href} />}
        className="flex-col items-start gap-1"
      >
        <span className="text-sm leading-none font-medium">{title}</span>
        <span className="line-clamp-2 text-xs leading-snug text-muted-foreground">
          {description}
        </span>
      </NavigationMenuLink>
    </li>
  );
}
