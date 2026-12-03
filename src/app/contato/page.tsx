import ContactForm from "@/components/contact/contact-form";
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Contato",
};

export default function Contato() {
    return(
        <main className="flex min-h-screen flex-col items-center justify-center p-6">
            <ContactForm />
        </main>
    )
}