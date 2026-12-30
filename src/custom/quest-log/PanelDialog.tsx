import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { PANEL_LABEL, PANEL_PARTS, type PanelChoice } from './panel';

/** Which of the time, the weather and the photos this screen shows. */
export function PanelDialog({ choice, onChange, onClose }: {
  choice: PanelChoice;
  onChange: (choice: PanelChoice) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-sm" data-panel-dialog>
        <DialogTitle>Beside the map</DialogTitle>
        <DialogDescription>What this screen shows. Other screens keep their own.</DialogDescription>
        {PANEL_PARTS.map((part) => (
          <label key={part} className="flex min-h-[44px] items-center justify-between gap-3 font-bold">
            {PANEL_LABEL[part]}
            <Switch checked={choice[part]} onCheckedChange={(on) => onChange({ ...choice, [part]: on })} />
          </label>
        ))}
      </DialogContent>
    </Dialog>
  );
}
