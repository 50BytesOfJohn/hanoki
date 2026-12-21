import { Select, SelectContent, SelectItem, SelectTrigger } from "@hanoki/ui/components/select";

/** A setting with a few named choices: the Soft select, 220 px (DECISIONS.md, Settings round 1). */
export function OptionSelect<T extends string>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ id: T; label: string }>;
  disabled?: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <Select
      value={value}
      items={options.map((option) => ({ value: option.id, label: option.label }))}
      disabled={disabled}
      onValueChange={(next) => {
        const option = options.find((candidate) => candidate.id === next);
        if (option) onChange(option.id);
      }}
    >
      <SelectTrigger aria-label={label} className="w-55" />
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.id} value={option.id}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
