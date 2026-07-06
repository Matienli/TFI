import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AnimationOptions } from 'ngx-lottie';
import { AnimationItem } from 'lottie-web';
import { SplashScreen } from '@capacitor/splash-screen';
import { supabase } from '../services/supabase.service';

@Component({
    standalone: false,
    selector: 'app-splash',
    templateUrl: './splash.page.html',
    styleUrls: ['./splash.page.scss'],
})
export class SplashPage implements OnInit {
    options: AnimationOptions = {
        path: '/assets/logo-animado-beige.json',
        loop: false,
        autoplay: true,
    };

    animationItem!: AnimationItem;

    constructor(private router: Router) {}

    ngOnInit() {
        setTimeout(async () => {
            const {
                data: { session },
            } = await supabase.auth.getSession();

            if (session) {
                this.router.navigate(['/inicio'], { replaceUrl: true });
            } else {
                this.router.navigate(['/ingresar'], { replaceUrl: true });
            }
        }, 4200);
    }

    async onAnimationCreated(animation: AnimationItem) {
        this.animationItem = animation;
        await SplashScreen.hide();

        setTimeout(() => {
            const audio = new Audio('/assets/audio/sonido-splash.mp3');
            audio.volume = 0.8;
            audio.play().catch(() => {});
        }, 450);

        animation.addEventListener('complete', () => {
            setTimeout(() => {
                animation.setDirection(-1);
                animation.play();
            }, 1000);
        });
    }
}
