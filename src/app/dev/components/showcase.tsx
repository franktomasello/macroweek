"use client";

import { PlusIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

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
      </Section>
    </main>
  );
}
