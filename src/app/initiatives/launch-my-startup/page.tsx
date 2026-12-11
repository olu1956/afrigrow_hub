import type { Metadata } from "next";
import { Bot, Building2, ClipboardList, Megaphone, Rocket } from "lucide-react";
import { InitiativePage } from "@/components/landing/InitiativePage";

export const metadata: Metadata = {
  title: "Launch My Startup — AfriGrow Hub",
  description:
    "Save a startup idea for any country, then use AfriGrow profile, directory, and marketing tools. A saved project does not register a company.",
};

export default function LaunchMyStartupPage() {
  return (
    <InitiativePage
      eyebrow="Initiatives"
      title="Launch My Startup"
      description="Starting in Africa, the UK, or another country? Save the idea, the market, and what you already have, then use the profile, directory, and marketing tools on AfriGrow Hub. Saving a project does not register a company."
      highlights={[
        {
          icon: ClipboardList,
          title: "My startup workspace",
          description:
            "Save one or more ideas with country, customers, budget, and stage. Blank answers stay blank, and you can resume later.",
        },
        {
          icon: Rocket,
          title: "Launch in days, not months",
          description:
            "Set up a credible business presence quickly with the Profile Agent.",
        },
        {
          icon: Building2,
          title: "Directory listing",
          description:
            "Get discovered by buyers and partners browsing the AfriGrow business directory.",
        },
        {
          icon: Megaphone,
          title: "First marketing campaigns",
          description:
            "Generate social posts, WhatsApp promos, and launch announcements in minutes.",
        },
        {
          icon: Bot,
          title: "AI agents on day one",
          description:
            "Activate marketing, growth, and CRM agents as soon as you join.",
        },
      ]}
      steps={[
        {
          title: "Create your free account",
          description:
            "Sign up with your business name, type, and contact details — takes under 5 minutes.",
        },
        {
          title: "Save a startup project",
          description:
            "Record the idea and the country you will serve. Leave unknown questions blank and return when you know more.",
        },
        {
          title: "Build your profile",
          description:
            "Add your story, services, and location so customers know who you are.",
        },
        {
          title: "Promote and connect",
          description:
            "Launch your first campaign and start matching with suppliers, buyers, or partners.",
        },
      ]}
      cta={{
        label: "Start your plan",
        href: "/dashboard/startup",
        secondary: { label: "Join free", href: "/join" },
      }}
    />
  );
}
