
"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Settings } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { translations, Language } from "@/lib/i18n";

export function ApiKeyDialog({
  onKeyChange,
  lang = 'en',
}: {
  onKeyChange?: (key: string) => void;
  lang?: Language;
}) {
  const t = translations[lang];
  const [open, setOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");

  useEffect(() => {
    const storedKey = localStorage.getItem("novita_api_key");
    if (storedKey) {
      setApiKey(storedKey);
      if (onKeyChange) {
        onKeyChange(storedKey);
      }
    }
  }, [onKeyChange]);

  const handleSave = () => {
    if (!apiKey.trim()) {
      localStorage.removeItem("novita_api_key");
      toast({
        title: "Key Removed",
      });
    } else {
      localStorage.setItem("novita_api_key", apiKey.trim());
      toast({
        title: "Key Saved",
      });
    }
    if (onKeyChange) {
      onKeyChange(apiKey.trim());
    }
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon">
          <Settings className="h-5 w-5" />
          <span className="sr-only">{t.settings}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{t.settings}</DialogTitle>
          <DialogDescription>
            {t.apiKeyDesc}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="api-key" className="text-right">
              {t.apiKey}
            </Label>
            <Input
              id="api-key"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="col-span-3"
              placeholder="sk-..."
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t.cancel}</Button>
          <Button type="submit" onClick={handleSave}>
            {t.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
