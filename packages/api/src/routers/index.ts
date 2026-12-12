import { protectedProcedure, publicProcedure, router } from "../index";
import { calendarRouter } from "./calendar";
import { favoritesRouter } from "./favorites";

export const appRouter = router({
	calendar: calendarRouter,
	healthCheck: publicProcedure.query(() => {
		return "OK";
	}),
	favorites: favoritesRouter,
	privateData: protectedProcedure.query(({ ctx }) => {
		return {
			message: "This is private",
			user: ctx.session.user,
		};
	}),
});
export type AppRouter = typeof appRouter;
