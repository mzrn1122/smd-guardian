import { Link2, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function UpcomingDose() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Link2 className="h-3.5 w-3.5" />
          Upcoming Dose
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border border-border">
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
            <Clock className="h-4 w-4 text-primary" />
          </div>
          <div className="flex-1">
            <p className="terminal text-lg font-semibold">04:00 PM</p>
            <p className="text-xs text-muted-foreground">Antibiotics</p>
          </div>
          <span className="text-[10px] uppercase tracking-wider px-2 py-1 rounded bg-primary/10 text-primary font-semibold">
            Waiting
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
