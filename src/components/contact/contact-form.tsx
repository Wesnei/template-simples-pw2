"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
	Card,
	CardHeader,
	CardTitle,
	CardDescription,
	CardContent,
	CardFooter,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import { enviarContatoAction, ContactActionState } from "@/app/actions";

const initialState: ContactActionState = {
	open: false,
	success: false,
	message: "",
};

export default function ContactForm() {
	const formRef = useRef<HTMLFormElement>(null);
	const [state, formAction, isPending] = useActionState(
		enviarContatoAction,
		initialState
	);
	const [dismissedState, setDismissedState] =
		useState<ContactActionState | null>(null);

	const modalOpen = state.open && dismissedState !== state;

	useEffect(() => {
		if (state.open && state.success) {
			formRef.current?.reset();
		}
	}, [state]);

	return (
		<>
			<Card className="w-full max-w-md font-sans">
				<CardHeader>
					<CardTitle className="text-3xl text-center font-bold">
						ENTRE EM CONTATO
					</CardTitle>
					<CardDescription className="text-center">
						Preencha o formulário. Entraremos em contato em breve.
					</CardDescription>
				</CardHeader>

				<form ref={formRef} action={formAction}>
					<CardContent>
						<Label htmlFor="name" className="mt-4 font-bold">
							NOME:
						</Label>
						<Input
							type="text"
							id="name"
							name="name"
							placeholder="DIGITE SEU NOME"
							className="mt-2"
							required
						/>

						<Label htmlFor="email" className="mt-2 font-bold">
							EMAIL:
						</Label>
						<Input
							type="email"
							id="e-mail"
							name="e-mail"
							placeholder="ailton@email.com"
							className="mt-2"
							required
						/>

						<Label htmlFor="phone" className="mt-2 font-bold">
							TELEFONE / WHATSAPP:
						</Label>
						<Input
							type="tel"
							id="phone"
							name="phone"
							placeholder="(99)99999-9999"
							className="mt-2"
						/>

						<Label htmlFor="subject" className="mt-2 font-bold">
							ASSUNTO:
						</Label>
						<Input
							type="text"
							id="subject"
							name="subject"
							placeholder="EX: ORÇAMENTO, DÚVIDA, SUPORTE"
							className="mt-2"
							required
						/>

						<Label htmlFor="message" className="mt-2 font-bold">
							MENSAGEM:
						</Label>
						<Input
							type="text"
							id="message"
							name="message"
							placeholder="DIGITE UMA MENSAGEM PARA NOSSA EQUIPE"
							className="mt-2"
							required
						/>
					</CardContent>

					<CardFooter className="flex justify-center mt-4">
						<Button
							type="submit"
							disabled={isPending}
							className="bg-green-700 font-bold cursor-pointer hover:bg-yellow-500 disabled:opacity-50"
						>
							{isPending ? "ENVIANDO..." : "ENVIAR"}
						</Button>
					</CardFooter>
				</form>
			</Card>

			{modalOpen && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
					<div className="w-full max-w-sm rounded-lg bg-white p-6 text-center shadow-xl">
						<h3
							className={`text-xl font-bold ${
								state.success ? "text-green-700" : "text-red-600"
							}`}
						>
							{state.success ? "Tudo certo!" : "Ops! Algo deu errado"}
						</h3>

						<p className="mt-2 text-sm text-gray-700">{state.message}</p>

						<Button
							type="button"
							onClick={() => setDismissedState(state)}
							className={`mt-5 w-full font-bold text-white cursor-pointer ${
								state.success
									? "bg-green-700 hover:bg-green-800"
									: "bg-red-600 hover:bg-red-700"
							}`}
						>
							FECHAR
						</Button>
					</div>
				</div>
			)}
		</>
	);
}