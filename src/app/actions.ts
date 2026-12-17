"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

export type ContactActionState = {
	open: boolean;
	success: boolean;
	message: string;
};

export async function enviarContatoAction(
	_prevState: ContactActionState,
	formData: FormData
): Promise<ContactActionState> {
	const name = formData.get("name") as string;
	const email = formData.get("email") as string;
	const phone = formData.get("phone") as string;
	const subject = formData.get("subject") as string;
	const message = formData.get("message") as string;

	if (!name || !email || !subject || !message) {
		return {
			open: true,
			success: false,
			message: "Preencha todos os campos obrigatórios antes de enviar.",
		};
	}

	try {
		await prisma.contact.create({
			data: {
				name,
				email,
				phone: phone || null,
				subject,
				message,
			},
		});

		revalidatePath("/contato");

		return {
			open: true,
			success: true,
			message: "Mensagem enviada com sucesso! Entraremos em contato em breve.",
		};
	} catch {
		return {
			open: true,
			success: false,
			message: "Não foi possível enviar sua mensagem. Tente novamente.",
		};
	}
}