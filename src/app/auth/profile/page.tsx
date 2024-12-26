"use client";

import { Suspense, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { motion } from "framer-motion";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { useToast } from "~/hooks/use-toast";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "~/components/ui/form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { ArrowRight, Lock } from "lucide-react";
import { createEnumFromFormSchema } from "~/lib/createEnumFromFormSchema";
import { QuestionInput } from "./_components/questionInput";
import { TextInput } from "./_components/textInput";
import { api } from "~/trpc/react";
import { LoadingComponent } from "~/components/ui/loading-component";

// Custom validation function to check if a value is an instance of File
const isFile = (value: unknown): value is File => {
  return typeof File !== "undefined" && value instanceof File;
};

const formSchema = z.object({
  email: z.string().email("Invalid email address"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  phoneNumber: z.string().min(10, "Phone number is required"),
  picture: z
    .any()
    .refine(isFile, "Must be a file")
    .refine((file) => file.size <= 5000000, "File size must be less than 5MB")
    .refine(
      (file) => ["image/jpeg", "image/png", "image/gif"].includes(file.type),
      "Please only use image files that are a JPEG, PNG, or GIF",
    ),
  questions: z
    .array(
      z
        .string()
        .min(10, "Question must be at least 10 characters")
        .max(200, "Question must be less than 200 characters"),
    )
    .length(7),
});

type formSchemaType = z.infer<typeof formSchema>;

const formInputNames = createEnumFromFormSchema<typeof formSchema.shape>(
  formSchema.shape,
);

export default function UserProfileSetup() {
  const { user } = useUser();
  const router = useRouter();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: profile, isLoading } =
    api.profile.getProfileOfCurrentUser.useQuery();

  const form = useForm<formSchemaType>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      [formInputNames.email]: user?.primaryEmailAddress?.emailAddress ?? "",
      [formInputNames.firstName]: user?.firstName ?? "",
      [formInputNames.lastName]: user?.lastName ?? "",
      [formInputNames.phoneNumber]: user?.primaryPhoneNumber?.phoneNumber ?? "",
      [formInputNames.picture]: undefined,
      [formInputNames.questions]: Array(7).fill(""),
    },
    mode: "onBlur",
  });

  async function onSubmit(values: formSchemaType) {
    setIsSubmitting(true);
    try {
      // TODO: Implement API call to save user profile data
      console.log(values);
      toast({
        title: "Profile setup complete",
        description: "Your profile has been successfully set up.",
      });
      router.push("/discovery"); // Redirect to discovery page
    } catch {
      toast({
        title: "Error",
        description:
          "There was an error setting up your profile. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <LoadingComponent isLoading={isLoading}>
      <div className="container mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        <h1 className="mb-4 text-center text-3xl font-bold sm:mb-8 sm:text-4xl">
          Set Up Your Profile
        </h1>
        <p className="mb-6 text-center text-base text-gray-600 sm:mb-8 sm:text-lg">
          Complete your profile to start connecting with others. All fields are
          required.
        </p>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-8 sm:space-y-12"
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="space-y-6 sm:space-y-8"
            >
              <h2 className="mb-2 text-xl font-semibold sm:mb-4 sm:text-2xl">
                Your 7 Questions
              </h2>
              <p className="text-base text-gray-600 sm:text-lg">
                We recommend open ended questions that help you get to know
                someone.{" "}
              </p>

              <ul className="list-disc pl-6 text-sm sm:text-base">
                <li>
                  <span className="font-semibold">Bad: </span>Do you like to
                  read?
                </li>
                <li>
                  <span className="font-semibold">Good: </span>What is your
                  favorite book?
                </li>
                <li>
                  <span className="font-semibold">Better: </span>What is your
                  favorite book and why?
                </li>
                <li>
                  <span className="font-semibold">Best: </span> Books have been
                  a huge influence in my life; what impact have your favorite
                  books had on who you are today?
                </li>
              </ul>
              <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
                {Array.from({ length: 6 }).map((_, index) => (
                  <QuestionInput
                    key={index}
                    formLabel={`Question ${index + 1}`}
                    form={form}
                    inputName={`${formInputNames.questions}.${index}`}
                  />
                ))}
              </div>

              <div className="flex justify-center">
                <div className="w-full md:w-2/3">
                  <QuestionInput
                    formLabel="Final Question"
                    form={form}
                    inputName={`${formInputNames.questions}.6`}
                  />
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
            >
              <Card className="border-2 border-primary">
                <CardHeader>
                  <CardTitle className="flex items-center text-xl sm:text-2xl">
                    <Lock className="mr-2" size={24} />
                    Private Information
                  </CardTitle>
                  <CardDescription>
                    This information will only be shared when you make a
                    connection.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
                    <TextInput
                      form={form}
                      formLabel="First Name"
                      inputName={formInputNames.firstName}
                      type="text"
                      placeholder="Your given name"
                    />
                    <TextInput
                      form={form}
                      formLabel="Last Name"
                      inputName={formInputNames.lastName}
                      type="text"
                      placeholder="Your family name"
                    />
                    <TextInput
                      form={form}
                      formLabel="Phone Number"
                      inputName={formInputNames.phoneNumber}
                      type="tel"
                      placeholder="(123) 456-7890"
                    />
                    <TextInput
                      form={form}
                      formLabel="Email"
                      inputName={formInputNames.email}
                      type="email"
                      placeholder="your@email.com"
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name={formInputNames.picture}
                    render={({
                      field: { onChange, value: _value, ...rest },
                    }) => (
                      <FormItem>
                        <FormLabel>Profile Picture</FormLabel>
                        <FormControl>
                          <Input
                            type="file"
                            accept="image/*"
                            onChange={(e) => onChange(e.target.files?.[0])}
                            {...rest}
                          />
                        </FormControl>
                        <FormDescription>
                          Upload a profile picture (max 5MB).
                        </FormDescription>
                        <div className="h-5">
                          <FormMessage />
                        </div>
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.6 }}
              className="flex justify-center"
            >
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-4 text-base sm:py-6 sm:text-lg md:w-2/3"
              >
                {isSubmitting ? (
                  "Submitting..."
                ) : (
                  <>
                    Complete Profile Setup
                    <ArrowRight className="ml-2" size={20} />
                  </>
                )}
              </Button>
            </motion.div>
          </form>
        </Form>
      </div>
    </LoadingComponent>
  );
}
