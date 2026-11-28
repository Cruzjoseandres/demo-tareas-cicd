pipeline {
    agent any

    options {
        timestamps()
    }

    stages {
        stage('Validar Compose') {
            steps {
                sh 'docker compose -p demo-tareas-cicd config -q'
            }
        }

        stage('Pruebas') {
            steps {
                sh 'docker build -t demo-tareas-cicd-backend-test ./backend'
                sh 'docker run --rm demo-tareas-cicd-backend-test npm test'
            }
        }

        stage('Build') {
            steps {
                sh 'docker compose -p demo-tareas-cicd build frontend backend'
            }
        }

        stage('Despliegue') {
            steps {
                sh 'docker compose -p demo-tareas-cicd up -d --no-deps --force-recreate frontend backend'
                sh '''
                    for service_url in \
                        http://backend:3000/api/health \
                        http://frontend:80/
                    do
                        healthy=false
                        for attempt in $(seq 1 20)
                        do
                            if curl -sf "$service_url" > /dev/null
                            then
                                healthy=true
                                break
                            fi
                            sleep 1
                        done

                        if [ "$healthy" != "true" ]
                        then
                            echo "El servicio $service_url no respondió después de 20 intentos."
                            exit 1
                        fi
                    done
                '''
                echo 'CI/CD completado. Aplicación actualizada.'
            }
        }
    }
}
