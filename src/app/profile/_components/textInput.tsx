import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import type { UseFormReturn, FieldValues, Path } from "react-hook-form";

interface TextInputProps<T extends FieldValues> {
  form: UseFormReturn<T>;
  formLabel: string;
  inputName: keyof T;
  type: string;
  placeholder: string;
}

export const TextInput = <T extends FieldValues>({
  form,
  formLabel,
  inputName,
  type,
  placeholder,
}: TextInputProps<T>) => (
  <FormField
    key={String(inputName)}
    control={form.control}
    name={inputName as Path<T>}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{formLabel}</FormLabel>
        <FormControl>
          <Input
            type={type}
            placeholder={placeholder}
            {...field}
            onBlur={async () => {
              field.onBlur();
              await form.trigger(inputName as Path<T>);
            }}
          />
        </FormControl>
        <div className="h-5">
          <FormMessage />
        </div>
      </FormItem>
    )}
  />
);
