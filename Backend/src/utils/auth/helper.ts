export const setauthcookie = (res: any, refreshToken: string, accessToken: string) => {
    res.cookie('refreshToken', refreshToken,
    { httpOnly: true, 
        secure: true, 
        maxAge: 15*60*1000 
    });

    res.cookie('accessToken', accessToken,
    { httpOnly: true, 
        secure: true, 
        maxAge: 7*24*60*60*1000 
    }); 
}
