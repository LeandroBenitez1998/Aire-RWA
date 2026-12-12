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
import { cn } from "@/lib/utils";

type NavItem = { title: string; description: string; href: string };

const RESIDENTS: NavItem[] = [
  {
    title: "Cada cuota suma",
    description: "Parte alquiler, parte participación a tu nombre.",
    href: "/#cuotas",
  },
  {
    title: "Tus ahorros, en escrow",
    description: "Bloqueados en un contrato en Cardano.",
    href: "/#escrow",
  },
];

const TRANSPARENCY: NavItem[] = [
  {
    title: "Lo que garantiza el contrato",
    description: "Reglas que hace cumplir el validador.",
    href: "/#garantias",
  },
  {
    title: "Verificalo en la cadena",
    description: "Transacciones reales en Cardano preprod.",
    href: "/pruebas",
  },
  {
    title: "Aviso legal",
    description: "Qué representa la participación y qué no.",
    href: "/#aviso-legal",
  },
];

const MOBILE_NAV = [
  {
    name: "Menú",
    items: [
      { href: "/#como-funciona", label: "Cómo funciona" },
      { href: "/validacion", label: "Por qué existe Aire" },
    ],
  },
  {
    name: "Residentes",
    items: RESIDENTS.map(({ href, title }) => ({ href, label: title })),
  },
  {
    name: "Transparencia",
    items: TRANSPARENCY.map(({ href, title }) => ({ href, label: title })),
  },
];

const DESKTOP_GROUPS = [
  { id: "residentes", name: "Residentes", items: RESIDENTS },
  { id: "transparencia", name: "Transparencia", items: TRANSPARENCY },
];

// Sits on top of the cloud hero, so it uses light text.
export function SiteHeader() {
  return (
    <header className="absolute inset-x-0 top-0 z-20 text-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
        <div className="flex items-center gap-2">
          <MobileNav nav={MOBILE_NAV} className="text-white" />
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
                Producto
              </NavigationMenuTrigger>
              <NavigationMenuContent className="grid w-[500px] grid-cols-2 gap-4 p-3">
                {DESKTOP_GROUPS.map((group) => (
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
                Cómo funciona
              </NavigationMenuLink>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuLink
                render={<Link href="/validacion" />}
                className="px-3 py-1.5 font-medium text-white hover:bg-white/15 focus:bg-white/15"
              >
                Por qué existe
              </NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>

        <div className="flex flex-1 items-center justify-end">
          <Link
            href="/#como-funciona"
            className={cn(
              buttonVariants({ size: "sm" }),
              "bg-white text-[#0b2547] hover:bg-white/90",
            )}
          >
            Quiero sumarme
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
