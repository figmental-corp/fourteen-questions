import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "~/components/ui/form";
import { Input } from "~/components/ui/input";
import type { UseFormReturn } from "react-hook-form";

interface TextInputProps {
  form: UseFormReturn<any>;
  formLabel: string;
  inputName: string;
  type: string;
  placeholder: string;
}

export const TextInput = ({
  form,
  formLabel,
  inputName,
  type,
  placeholder,
}: TextInputProps) => (
  <FormField
    key={inputName}
    control={form.control}
    name={inputName}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{formLabel}</FormLabel>
        <FormControl>
          <Input
            type={type}
            placeholder={placeholder}
            {...field}
            onBlur={() => {
              field.onBlur();
              form.trigger(inputName);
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
