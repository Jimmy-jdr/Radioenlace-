// Una dirección concreta de la app antigua (por ejemplo, la del manual) lleva a la misma en la nueva
location.replace('https://radioenlace.jaimakes.com/' + location.pathname.replace(/^\/Radioenlace-\//i, '') + location.search + location.hash);
