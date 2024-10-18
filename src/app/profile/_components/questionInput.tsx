import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "~/components/ui/form";
import { Textarea } from "~/components/ui/textarea";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";

interface QuestionInputProps<T extends FieldValues> {
  form: UseFormReturn<T>;
  inputName: Path<T>;
  formLabel: string;
}

export const QuestionInput = <T extends FieldValues>({
  form,
  inputName,
  formLabel,
}: QuestionInputProps<T>) => (
  <FormField
    key={inputName}
    control={form.control}
    name={inputName}
    render={({ field }) => (
      <FormItem>
        <FormLabel className="text-lg">{formLabel}</FormLabel>
        <FormControl>
          <Textarea
            placeholder={`What would you ask to get to know someone?`}
            className="h-24 resize-none"
            {...field}
            onBlur={async () => {
              field.onBlur();
              await form.trigger(inputName);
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
