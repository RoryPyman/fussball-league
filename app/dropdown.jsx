"use client";

import { useCallback, useState } from "react";
import { Select } from "@base-ui/react/select";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { Check, ChevronDown, Search } from "lucide-react";
import { key } from "../lib/league.mjs";

export function Dropdown({ label, value, onChange, options, icon: Icon, score, placeholder }) {
  const [container, setContainer] = useState(null);
  const bindTrigger = useCallback((node) => {
    if (node) setContainer(node.closest("dialog"));
  }, []);
  return (
    <Select.Root items={options} value={value} onValueChange={onChange} modal={false}>
      <Select.Trigger
        ref={bindTrigger}
        aria-label={label}
        className={score ? "dropdown-trigger score-trigger" : "dropdown-trigger"}
      >
        {Icon && <Icon className="dropdown-symbol" aria-hidden="true" />}
        <Select.Value className="dropdown-value" placeholder={placeholder} />
        <Select.Icon className="dropdown-chevron">
          <ChevronDown aria-hidden="true" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal container={container ?? undefined}>
        <Select.Positioner
          className="dropdown-positioner"
          align="start"
          sideOffset={6}
          alignItemWithTrigger={false}
        >
          <Select.Popup className="dropdown-panel dropdown-popup">
            <Select.List className="dropdown-list">
              {options.map(({ value: item, label: text }) => (
                <Select.Item key={item} value={item} className="dropdown-option">
                  <Select.ItemText>{text}</Select.ItemText>
                  <Select.ItemIndicator className="dropdown-check">
                    <Check aria-hidden="true" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

export function DropdownSearch({ value, onChange, options, placeholder, icon: Icon = Search, label }) {
  return (
    <Autocomplete.Root
      items={options}
      value={value}
      onValueChange={onChange}
      filter={(item, query) => key(item).includes(key(query))}
      openOnInputClick
    >
      <span className="dropdown-search">
        <Icon aria-hidden="true" />
        <Autocomplete.Input aria-label={label} placeholder={placeholder} autoComplete="off" />
        <ChevronDown aria-hidden="true" />
      </span>
      <Autocomplete.Portal>
        <Autocomplete.Positioner align="start" sideOffset={6} className="dropdown-positioner">
          <Autocomplete.Popup className="dropdown-panel dropdown-popup">
            <Autocomplete.Empty className="dropdown-empty">
              No matching players
            </Autocomplete.Empty>
            <Autocomplete.List className="dropdown-list">
              {(name) => (
                <Autocomplete.Item key={name} value={name} className="dropdown-option">
                  {name}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
