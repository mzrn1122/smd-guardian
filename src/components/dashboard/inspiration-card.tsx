import { Quote } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const quotes = [
  {
    text: "Caregiving often calls us to lean into love we didn't know possible.",
    author: "Daily Inspiration",
  },
  {
    text: "To care for those who once cared for us is one of the highest honors.",
    author: "Tia Walker",
  },
  {
    text: "The best way to find yourself is to lose yourself in the service of others.",
    author: "Mahatma Gandhi",
  },
];

export function InspirationCard() {
  // Deterministic daily pick to avoid hydration mismatch
  const today = new Date();
  const idx = (today.getMonth() * 31 + today.getDate()) % quotes.length;
  const q = quotes[idx];

  return (
    <Card className="relative overflow-hidden">
      <Quote className="absolute top-4 right-4 h-12 w-12 text-primary/10" />
      <CardContent className="pt-6">
        <p className="text-sm italic text-foreground/90 leading-relaxed">
          &ldquo;{q.text}&rdquo;
        </p>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-4 font-semibold">
          — {q.author}
        </p>
      </CardContent>
    </Card>
  );
}
