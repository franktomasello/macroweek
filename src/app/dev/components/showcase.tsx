"use client";

import { useState } from "react";
import { CircleAlertIcon, InfoIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const MACROS = [
  { label: "Protein", grams: 180 },
  { label: "Carbs", grams: 320 },
  { label: "Fat", grams: 110 },
  { label: "Fiber", grams: 100 },
];

// Class names are written out so that Tailwind generates them.
const SWATCHES = [
  { name: "background", fill: "bg-background" },
  { name: "card", fill: "bg-card" },
  { name: "popover", fill: "bg-popover" },
  { name: "secondary", fill: "bg-secondary" },
  { name: "muted", fill: "bg-muted" },
  { name: "accent", fill: "bg-accent" },
  { name: "foreground", fill: "bg-foreground" },
  { name: "muted-foreground", fill: "bg-muted-foreground" },
  { name: "border", fill: "bg-border" },
  { name: "input", fill: "bg-input" },
  { name: "ring", fill: "bg-ring" },
  { name: "primary", fill: "bg-primary" },
  { name: "primary-foreground", fill: "bg-primary-foreground" },
  { name: "training", fill: "bg-training" },
  { name: "training-foreground", fill: "bg-training-foreground" },
  { name: "destructive", fill: "bg-destructive" },
  { name: "chart-1", fill: "bg-chart-1" },
  { name: "chart-2", fill: "bg-chart-2" },
  { name: "chart-3", fill: "bg-chart-3" },
  { name: "chart-4", fill: "bg-chart-4" },
  { name: "chart-5", fill: "bg-chart-5" },
];

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">{title}</h2>
      <Card>
        <CardContent className="flex flex-col gap-6">{children}</CardContent>
      </Card>
    </section>
  );
}

function Example({
  state,
  children,
}: {
  state: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm text-muted-foreground">{state}</p>
      {children}
    </div>
  );
}

const DAY_TYPES = [
  { value: "training", label: "Training" },
  { value: "rest", label: "Rest" },
  { value: "cardio", label: "Cardio only" },
];

function SampleSelect({
  id,
  label,
  value,
  disabled,
  error,
}: {
  id: string;
  label: string;
  value?: string;
  disabled?: boolean;
  error?: string;
}) {
  return (
    <Field
      data-invalid={error ? "true" : undefined}
      data-disabled={disabled ? "true" : undefined}
    >
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select items={DAY_TYPES} defaultValue={value} disabled={disabled}>
        <SelectTrigger
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        >
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent>
          {DAY_TYPES.map((type) => (
            <SelectItem key={type.value} value={type.value}>
              {type.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}

function SampleSwitch({
  id,
  label,
  on,
  disabled,
  error,
}: {
  id: string;
  label: string;
  on?: boolean;
  disabled?: boolean;
  error?: string;
}) {
  return (
    <Field
      data-invalid={error ? "true" : undefined}
      data-disabled={disabled ? "true" : undefined}
    >
      <div className="flex items-center gap-2">
        <Switch
          id={id}
          defaultChecked={on}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
      </div>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}

// Numbers, not date strings, which would parse as UTC. A fixed month keeps the
// page the same on every day.
function SampleCalendar() {
  const [day, setDay] = useState<Date | undefined>(new Date(2027, 0, 6));
  return (
    <Calendar
      mode="single"
      selected={day}
      onSelect={setDay}
      defaultMonth={new Date(2027, 0)}
    />
  );
}

function SampleMonthPicker() {
  return (
    <Calendar
      mode="single"
      captionLayout="dropdown"
      defaultMonth={new Date(2027, 0)}
      startMonth={new Date(2026, 0)}
      endMonth={new Date(2028, 11)}
    />
  );
}

// More than any phone can show at once.
const LONG_LINES = Array.from(
  { length: 40 },
  (_, i) => `Sample line ${i + 1} of a long form.`,
);

function LongContent() {
  return (
    <div className="flex flex-col gap-2">
      {LONG_LINES.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

function OverlayExamples() {
  return (
    <>
      <Example state="Dropdown menu">
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" />}>
            Open menu
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuGroup>
              <DropdownMenuLabel>Cardio session</DropdownMenuLabel>
              <DropdownMenuItem>Edit session</DropdownMenuItem>
              <DropdownMenuItem>Copy session</DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>Move to</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem>Monday</DropdownMenuItem>
                  <DropdownMenuItem>Friday</DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive">
              Delete session
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </Example>
      <Example state="Popover with a calendar">
        <Popover>
          <PopoverTrigger render={<Button variant="outline" />}>
            Open calendar
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0">
            <SampleCalendar />
          </PopoverContent>
        </Popover>
      </Example>
      <Example state="Popover with month and year dropdowns">
        <Popover>
          <PopoverTrigger render={<Button variant="outline" />}>
            Open month picker
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0">
            <SampleMonthPicker />
          </PopoverContent>
        </Popover>
      </Example>
      <Example state="Dialog">
        <Dialog>
          <DialogTrigger render={<Button variant="outline" />}>
            Open dialog
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit targets</DialogTitle>
              <DialogDescription>Targets for training days.</DialogDescription>
            </DialogHeader>
            <Field>
              <FieldLabel htmlFor="dialog-protein">Protein, grams</FieldLabel>
              <Input
                id="dialog-protein"
                inputMode="numeric"
                defaultValue="180"
              />
            </Field>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>
                Cancel
              </DialogClose>
              <Button>Save targets</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Example>
      <Example state="Sheet">
        <Sheet>
          <SheetTrigger render={<Button variant="outline" />}>
            Open sheet
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Week notes</SheetTitle>
              <SheetDescription>Dec 28 – Jan 3</SheetDescription>
            </SheetHeader>
            <div className="px-4">
              <Field>
                <FieldLabel htmlFor="sheet-notes">Notes</FieldLabel>
                <Textarea id="sheet-notes" />
              </Field>
            </div>
            <SheetFooter>
              <SheetClose render={<Button variant="outline" />}>
                Cancel
              </SheetClose>
              <Button>Save notes</Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </Example>
      <Example state="Dialog, taller than the screen">
        <Dialog>
          <DialogTrigger render={<Button variant="outline" />}>
            Open long dialog
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Long targets</DialogTitle>
              <DialogDescription>Scrolls inside the dialog.</DialogDescription>
            </DialogHeader>
            <LongContent />
            <DialogFooter>
              <Button>Save long targets</Button>
              <DialogClose render={<Button variant="outline" />}>
                Cancel
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Example>
      <Example state="Sheet, taller than the screen">
        <Sheet>
          <SheetTrigger render={<Button variant="outline" />}>
            Open long sheet
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Long notes</SheetTitle>
              <SheetDescription>Scrolls inside the sheet.</SheetDescription>
            </SheetHeader>
            <div className="px-4">
              <LongContent />
            </div>
            <SheetFooter>
              <SheetClose render={<Button variant="outline" />}>
                Cancel
              </SheetClose>
              <Button>Save long notes</Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </Example>
      <Example state="Drawer">
        <Drawer>
          <DrawerTrigger render={<Button variant="outline" />}>
            Open drawer
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>Log cardio</DrawerTitle>
              <DrawerDescription>One session at a time.</DrawerDescription>
            </DrawerHeader>
            <FieldGroup className="overflow-y-auto p-4">
              <Field>
                <FieldLabel htmlFor="drawer-label">Label</FieldLabel>
                <Input id="drawer-label" placeholder="Rowing" />
              </Field>
              <Field>
                <FieldLabel htmlFor="drawer-calories">
                  Calories burned
                </FieldLabel>
                <Input id="drawer-calories" inputMode="numeric" />
              </Field>
            </FieldGroup>
            <DrawerFooter>
              <DrawerClose render={<Button variant="outline" />}>
                Cancel
              </DrawerClose>
              <Button>Add session</Button>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      </Example>
    </>
  );
}

function MessageExamples() {
  return (
    <>
      <Example state="Alert">
        <Alert>
          <InfoIcon />
          <AlertTitle>Targets copied from last week</AlertTitle>
          <AlertDescription>
            Change them before you log your first day.
          </AlertDescription>
        </Alert>
      </Example>
      <Example state="Alert, error">
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>Your targets were not saved.</AlertTitle>
          <AlertDescription>
            They are still on this screen. Check your connection, then try
            again.
          </AlertDescription>
          <Button variant="outline" className="col-start-2 mt-2 w-fit">
            Try again
          </Button>
        </Alert>
      </Example>
      <Example state="Field error">
        <FieldError>Enter grams as a whole number, like 180.</FieldError>
      </Example>
      <Example state="Empty state">
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No logs yet for Dec 28 – Jan 3</EmptyTitle>
            <EmptyDescription>
              Log a workout, cardio or sleep to start this week.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </Example>
      <Example state="Skeleton">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-12 w-full" />
      </Example>
      <Example state="Spinner">
        <p className="flex items-center gap-2">
          <Spinner aria-hidden="true" />
          Loading your week…
        </p>
      </Example>
      <Example state="Toasts">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() =>
              toast("Targets saved", {
                description: "Training and rest days for Dec 28 – Jan 3.",
              })
            }
          >
            Show message
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast.error("Your targets were not saved.", {
                description: "Check your connection, then try again.",
              })
            }
          >
            Show error
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast("Copy last week?", {
                duration: 10_000,
                action: { label: "Copy", onClick: () => {} },
                cancel: { label: "Skip", onClick: () => {} },
              })
            }
          >
            Show choice
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast("Cardio session deleted", {
                duration: 10_000,
                action: { label: "Undo", onClick: () => {} },
              })
            }
          >
            Show undo
          </Button>
        </div>
      </Example>
    </>
  );
}

const VARIANTS = [
  { name: "Primary", variant: "default", text: "Save targets" },
  { name: "Outline", variant: "outline", text: "Copy last week" },
  { name: "Secondary", variant: "secondary", text: "Add note" },
  { name: "Ghost", variant: "ghost", text: "Cancel" },
  { name: "Destructive", variant: "destructive", text: "Delete session" },
  { name: "Link", variant: "link", text: "Edit targets" },
] as const;

export function Showcase() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">Component test page</h1>
        <p>Every control in every state. All values are samples.</p>
      </div>

      <Section title="Numbers and tags">
        <Example state="Four macro targets">
          <dl className="flex w-full justify-between gap-1">
            {MACROS.map(({ label, grams }) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="whitespace-nowrap">
                  <span className="text-3xl font-semibold tabular-nums">
                    {grams}
                  </span>{" "}
                  <span className="text-sm text-muted-foreground">g</span>
                </dd>
              </div>
            ))}
          </dl>
        </Example>
        <Separator />
        <Example state="Training and rest tags">
          <div className="flex gap-2">
            <Badge variant="training">Training</Badge>
            <Badge variant="rest">Rest</Badge>
          </div>
        </Example>
      </Section>

      <Section title="Colours">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {SWATCHES.map(({ name, fill }) => (
            <li key={name} className="flex flex-col gap-2">
              <span className="text-sm text-muted-foreground">{name}</span>
              <span className={`h-11 rounded-lg border ${fill}`} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Buttons">
        {VARIANTS.map(({ name, variant, text }) => (
          <div key={variant} className="flex flex-wrap gap-4">
            <Example state={name}>
              <Button variant={variant}>{text}</Button>
            </Example>
            <Example state={`${name}, disabled`}>
              <Button variant={variant} disabled>
                {text}
              </Button>
            </Example>
          </div>
        ))}
        <div className="flex flex-wrap gap-4">
          <Example state="Icon">
            <Button variant="outline" size="icon" aria-label="Add session">
              <PlusIcon />
            </Button>
          </Example>
          <Example state="Icon, disabled">
            <Button
              variant="outline"
              size="icon"
              aria-label="Add session"
              disabled
            >
              <PlusIcon />
            </Button>
          </Example>
        </div>
        <Example state="Primary, pending">
          <Button disabled aria-busy="true">
            <Spinner data-icon="inline-start" aria-hidden="true" />
            Saving…
          </Button>
        </Example>
        <Example state="Button group">
          <ButtonGroup>
            <Button variant="outline">Day</Button>
            <Button variant="outline">Week</Button>
            <Button variant="outline">Month</Button>
          </ButtonGroup>
        </Example>
        <Example state="Button group, one-character labels">
          <ButtonGroup>
            <Button variant="outline">1</Button>
            <Button variant="outline">2</Button>
            <Button variant="outline">3</Button>
          </ButtonGroup>
        </Example>
      </Section>

      <Section title="Text fields">
        <Example state="Input, empty">
          <Field>
            <FieldLabel htmlFor="input-empty">Workout label</FieldLabel>
            <Input id="input-empty" placeholder="Push day" />
          </Field>
        </Example>
        <Example state="Input, filled, numeric keypad">
          <Field>
            <FieldLabel htmlFor="input-filled">Protein, grams</FieldLabel>
            <Input id="input-filled" inputMode="numeric" defaultValue="180" />
          </Field>
        </Example>
        <Example state="Input, disabled">
          <Field data-disabled="true">
            <FieldLabel htmlFor="input-disabled">Carbs, grams</FieldLabel>
            <Input id="input-disabled" defaultValue="320" disabled />
          </Field>
        </Example>
        <Example state="Input, invalid">
          <Field data-invalid="true">
            <FieldLabel htmlFor="input-invalid">Fat, grams</FieldLabel>
            <Input
              id="input-invalid"
              inputMode="numeric"
              defaultValue="18o"
              aria-invalid="true"
              aria-describedby="input-invalid-error"
            />
            <FieldError id="input-invalid-error">
              Enter grams as a whole number, like 180.
            </FieldError>
          </Field>
        </Example>
        <Example state="Textarea, empty">
          <Field>
            <FieldLabel htmlFor="textarea-empty">Week notes</FieldLabel>
            <Textarea id="textarea-empty" placeholder="How did the week go?" />
          </Field>
        </Example>
        <Example state="Textarea, filled">
          <Field>
            <FieldLabel htmlFor="textarea-filled">Hydration notes</FieldLabel>
            <Textarea
              id="textarea-filled"
              defaultValue="Drank less on the two travel days. Carried a bottle to the gym from Wednesday, which helped."
            />
          </Field>
        </Example>
        <Example state="Textarea, disabled">
          <Field data-disabled="true">
            <FieldLabel htmlFor="textarea-disabled">Workout note</FieldLabel>
            <Textarea
              id="textarea-disabled"
              defaultValue="Bench felt heavy."
              disabled
            />
          </Field>
        </Example>
        <Example state="Textarea, invalid">
          <Field data-invalid="true">
            <FieldLabel htmlFor="textarea-invalid">Cardio note</FieldLabel>
            <Textarea
              id="textarea-invalid"
              aria-invalid="true"
              aria-describedby="textarea-invalid-error"
            />
            <FieldError id="textarea-invalid-error">
              Write a note before you save.
            </FieldError>
          </Field>
        </Example>
        <Example state="Input group with a unit, decimal keypad">
          <Field>
            <FieldLabel htmlFor="group-unit">Sleep</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="group-unit"
                inputMode="decimal"
                defaultValue="7.5"
              />
              <InputGroupAddon align="inline-end">
                <InputGroupText>hours</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
          </Field>
        </Example>
        <Example state="Input group with a button">
          <Field>
            <FieldLabel htmlFor="group-button">Cardio label</FieldLabel>
            <InputGroup>
              <InputGroupInput id="group-button" defaultValue="Rowing" />
              <InputGroupAddon align="inline-end">
                <InputGroupButton>Clear</InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </Field>
        </Example>
        <Example state="Input group, button disabled while empty">
          <Field>
            <FieldLabel htmlFor="group-empty">Meal label</FieldLabel>
            <InputGroup>
              <InputGroupInput id="group-empty" />
              <InputGroupAddon align="inline-end">
                <InputGroupButton disabled>Clear</InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </Field>
        </Example>
        <Example state="Input group, disabled">
          <Field data-disabled="true">
            <FieldLabel htmlFor="group-disabled">Fiber</FieldLabel>
            <InputGroup>
              <InputGroupInput id="group-disabled" defaultValue="30" disabled />
              <InputGroupAddon align="inline-end">
                <InputGroupText>g</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
          </Field>
        </Example>
        <Example state="Input group with a line above or below">
          <Field>
            <FieldLabel htmlFor="group-above">Route</FieldLabel>
            <InputGroup>
              <InputGroupAddon align="block-start">
                <InputGroupText>Optional</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput id="group-above" />
            </InputGroup>
          </Field>
          <Field>
            <FieldLabel htmlFor="group-below">Distance</FieldLabel>
            <InputGroup>
              <InputGroupInput id="group-below" />
              <InputGroupAddon align="block-end">
                <InputGroupText>In kilometres</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
          </Field>
        </Example>
        <Example state="Textarea group">
          <Field>
            <FieldLabel htmlFor="group-textarea">Session note</FieldLabel>
            <InputGroup>
              <InputGroupTextarea id="group-textarea" />
              <InputGroupAddon align="block-end">
                <InputGroupText>Seen only by you</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
          </Field>
        </Example>
      </Section>

      <Section title="Choices">
        <Example state="Select, nothing chosen">
          <SampleSelect id="select-off" label="Day type, not chosen" />
        </Example>
        <Example state="Select, chosen">
          <SampleSelect id="select-on" label="Day type, chosen" value="rest" />
        </Example>
        <Example state="Select, disabled">
          <SampleSelect
            id="select-disabled"
            label="Day type, disabled"
            value="training"
            disabled
          />
        </Example>
        <Example state="Select, invalid">
          <SampleSelect
            id="select-invalid"
            label="Day type, invalid"
            error="Choose a day type."
          />
        </Example>
        <Separator />
        <Example state="Toggle: off, on, disabled">
          <div className="flex flex-wrap gap-2">
            <Toggle variant="outline">Notes</Toggle>
            <Toggle variant="outline" defaultPressed>
              Sleep
            </Toggle>
            <Toggle variant="outline" disabled>
              Cardio
            </Toggle>
          </div>
        </Example>
        <Example state="Toggle group, one on">
          <ToggleGroup defaultValue={["medium"]} aria-label="Effort">
            <ToggleGroupItem value="easy">Easy</ToggleGroupItem>
            <ToggleGroupItem value="medium">Medium</ToggleGroupItem>
            <ToggleGroupItem value="hard">Hard</ToggleGroupItem>
          </ToggleGroup>
        </Example>
        <Example state="Toggle group, disabled">
          <ToggleGroup
            defaultValue={["easy"]}
            aria-label="Effort, disabled"
            disabled
          >
            <ToggleGroupItem value="easy">Easy</ToggleGroupItem>
            <ToggleGroupItem value="medium">Medium</ToggleGroupItem>
            <ToggleGroupItem value="hard">Hard</ToggleGroupItem>
          </ToggleGroup>
        </Example>
        <Separator />
        <Example state="Tabs: on, off, disabled">
          <Tabs defaultValue="week">
            <TabsList>
              <TabsTrigger value="week">Week</TabsTrigger>
              <TabsTrigger value="trends">Trends</TabsTrigger>
              <TabsTrigger value="history" disabled>
                History
              </TabsTrigger>
            </TabsList>
            <TabsContent value="week">This week</TabsContent>
            <TabsContent value="trends">The last eight weeks</TabsContent>
          </Tabs>
        </Example>
        <Separator />
        <Example state="Switch, off">
          <SampleSwitch id="switch-off" label="Training day" />
        </Example>
        <Example state="Switch, on">
          <SampleSwitch id="switch-on" label="Rest day" on />
        </Example>
        <Example state="Switch, disabled">
          <SampleSwitch id="switch-disabled" label="Cardio day" on disabled />
        </Example>
        <Example state="Switch, invalid">
          <SampleSwitch
            id="switch-invalid"
            label="Confirm the week"
            error="Turn this on before you save."
          />
        </Example>
        <Separator />
        <Example state="Radio: on, off">
          <RadioGroup defaultValue="training" aria-label="Targets">
            <Field orientation="horizontal">
              <RadioGroupItem id="radio-on" value="training" />
              <FieldLabel htmlFor="radio-on">Training targets</FieldLabel>
            </Field>
            <Field orientation="horizontal">
              <RadioGroupItem id="radio-off" value="rest" />
              <FieldLabel htmlFor="radio-off">Rest targets</FieldLabel>
            </Field>
          </RadioGroup>
        </Example>
        <Example state="Radio, disabled">
          <RadioGroup aria-label="Targets, disabled" disabled>
            <Field orientation="horizontal" data-disabled="true">
              <RadioGroupItem id="radio-disabled" value="training" />
              <FieldLabel htmlFor="radio-disabled">Last week</FieldLabel>
            </Field>
          </RadioGroup>
        </Example>
        <Example state="Radio, invalid">
          <Field data-invalid="true">
            <RadioGroup aria-label="Sleep quality">
              <Field orientation="horizontal" data-invalid="true">
                <RadioGroupItem
                  id="radio-invalid"
                  value="3"
                  aria-invalid="true"
                  aria-describedby="radio-invalid-error"
                />
                <FieldLabel htmlFor="radio-invalid">Average</FieldLabel>
              </Field>
            </RadioGroup>
            <FieldError id="radio-invalid-error">
              Choose a sleep quality.
            </FieldError>
          </Field>
        </Example>
        <Example state="Choice card: checked, unchecked">
          <RadioGroup defaultValue="copy" aria-label="Start this week">
            <FieldLabel htmlFor="card-copy">
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldTitle>Copy last week</FieldTitle>
                  <FieldDescription>Same targets as before.</FieldDescription>
                </FieldContent>
                <RadioGroupItem id="card-copy" value="copy" />
              </Field>
            </FieldLabel>
            <FieldLabel htmlFor="card-blank">
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldTitle>Start blank</FieldTitle>
                  <FieldDescription>Type new targets.</FieldDescription>
                </FieldContent>
                <RadioGroupItem id="card-blank" value="blank" />
              </Field>
            </FieldLabel>
          </RadioGroup>
        </Example>
      </Section>

      <Section title="Overlays">
        <OverlayExamples />
      </Section>

      <Section title="Messages">
        <MessageExamples />
      </Section>
      {/* A caller's options, which must not drop the button styles. */}
      <Toaster toastOptions={{ duration: 8000 }} />
    </main>
  );
}
