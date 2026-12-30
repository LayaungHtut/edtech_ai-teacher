// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		interface Locals {
			user: {
				id: string;
				email: string;
				fullName: string;
				role: 'teacher' | 'lead_teacher' | 'admin';
				institutionId: string;
				canCreateClassrooms: boolean;
				canProposeCurriculum: boolean;
				canCreateMaterials: boolean;
			} | null;
			session: {
				id: string;
				userId: string;
				expiresAt: Date;
			} | null;
		}
		// interface Error {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
