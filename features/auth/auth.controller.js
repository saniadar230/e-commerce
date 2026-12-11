import authService from "./auth.service.js";
import { successResponse } from "../../helperFunctions/apiResponse.js";

// security settings
const refreshCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: "strict",
    path: "/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000
};

export class AuthController {

    constructor(authService) {
        this.authService = authService
    }


    login = async (req, res) => {
        const { email, password } = req.body;
        const result = await this.authService.login({ email, password })

        //refreshToken, data == accessToken, user{}
        const { refreshToken, ...data } = result;

        res.cookie("refreshToken", refreshToken, refreshCookieOptions)
        return successResponse(
            res,
            data,
            200,
            "log-in successful"
        )
    }


    // sign up method
    signup = async (req, res) => {
        const { name, email, password } = req.body;

        const user = await this.authService.signup({
            name, email, password
        })

        return successResponse(
            res,
            user,
            201,
            "Customer was created successfully!"
        );

    }

    refresh = async (req, res) => {
        const { refreshToken } = req.cookies;

        const result = await this.authService.refresh(refreshToken);

        // Extract the newly generated refresh token
        const { refreshToken: newRefreshToken, ...data } = result;

        // Replace the old cookie
        res.cookie("refreshToken", newRefreshToken, refreshCookieOptions);

        return successResponse(res, data, 200, "token refreshed");
    }

    logout = async (req, res) => {
        const { refreshToken } = req.cookies;
        const { maxAge, ...clearOptions } = refreshCookieOptions;

        await this.authService.logout(refreshToken);

        res.clearCookie("refreshToken", clearOptions);
        return successResponse(res, null, 200, "logged out");
    }
}


const authController = new AuthController(authService)
export default authController;